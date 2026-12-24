{
const $ = id => document.getElementById(id);
const NUM = ['spacing','width','depth','wobble','roundness','lopsided','tilt','rimWidth','rimHeight','wrinkle','foldSize','similar','spareDia','spareTop','spareLen','bead','shoulder','startSize','endSize','stops','stopSize','roadStops','finish','mix','vary','fTall','fWide','fThick','fSquare','fTip','fHook','fBelly','fFlat','fWing','fRib','fRibN','fTwist','sRidge','sFold','sNod','sPit','sFlow','sBroken','sWidth','sSharp','sFine','sUneven','sLong'];
const pct = v => Math.round(v * 100) + '%', sgn = v => v ? (v > 0 ? '+' : '−') + Math.round(Math.abs(v) * 100) : '0';
const fmt = { mix: pct, vary: v => v ? pct(v) : 'none', fTall: pct, fWide: pct, fThick: pct, fSquare: sgn, fTip: sgn, fHook: sgn, fBelly: sgn, fWing: sgn, fFlat: sgn, fRib: sgn, fTwist: sgn, fRibN: v => String(v),
  sRidge: pct, sFold: pct, sNod: pct, sPit: pct, sFlow: pct, sBroken: pct, sWidth: pct, sSharp: pct, sFine: pct, sUneven: pct, sLong: pct,
  spacing: v => v.toFixed(2) + ' mm', width: v => Math.round(v * 100) + '% of spacing', depth: v => v.toFixed(2) + ' mm', wobble: v => v.toFixed(2) + ' mm',
  roundness: v => Math.round(v * 100) + '%', lopsided: v => Math.round(v * 100) + '%', tilt: v => Math.round(v * 100) + '%', rimWidth: v => v.toFixed(1) + ' mm', rimHeight: v => v.toFixed(2) + ' mm', wrinkle: v => v.toFixed(2) + ' mm', foldSize: v => Math.round(v * 100) + '%', startSize: v => 'Ø ' + v.toFixed(1) + ' mm', endSize: v => 'Ø ' + v.toFixed(1) + ' mm', stops: v => v ? String(Math.round(v)) : 'none', roadStops: v => v ? String(Math.round(v)) : 'none', finish: v => v ? (v < 1 ? 'soft' : v < 2 ? 'smooth' : v < 3 ? 'very smooth' : 'softest') : 'off', stopSize: v => 'Ø ' + v.toFixed(1) + ' mm', bead: v => v <= 0 ? 'none' : v.toFixed(2) + ' mm high, ' + (v * 10 / 3).toFixed(1) + ' wide', shoulder: v => v.toFixed(1) + ' mm', similar: v => v >= 0.95 ? 'identical' : Math.round(v * 100) + '%', spareDia: v => v.toFixed(1) + ' mm', spareTop: v => v + ' mm', spareLen: v => v + ' mm' };
const SHAPE_NAME = { round: 'Round', lion: '狮子头 Lion head', tiger: '虎头 Tiger head', hat: '官帽 Official\'s hat', heart: '鸡心 Heart', lantern: '灯笼 Lantern', prince: "公子帽 Prince's hat", mute: "闷尖 Hidden tip", mill: "磨盘 Millstone", arhat: "罗汉头 Arhat head", buddha: "佛肚 Buddha belly", eagle: "鹰嘴 Eagle beak", three: "三棱 Three-ridged", four: "四棱 Four-ridged", twins: "连体 Conjoined twins", persian: "薄皮核桃 Persian walnut", black: "黑核桃 Black walnut", butter: "灰核桃 Butternut", manchu: "核桃楸 Manchurian walnut", heartnut: "心形核桃 Heartnut", peach: "桃核 Peach stone", europa: "木卫二 Europa", io: "木卫一 Io", phobos: "火卫一 Phobos", unknown: "未名星 Unknown world", moon: '月 Moon',
  mercury: '水星 Mercury', venus: '金星 Venus', earth: '地球 Earth', mars: '火星 Mars', jupiter: '木星 Jupiter', saturn: '土星 Saturn', uranus: '天王星 Uranus', neptune: '海王星 Neptune', pluto: '冥王星 Pluto' };
const BODY_INFO = {   // default surface, relief, and where the heights come from
  moon:    { tex: 'real', relief: 1.5, src: 'Lunar north points to the tip (+Y) and the near side, the face we see from Earth, faces up (+Z); the rim, if you add one, follows the edge of the moon as seen from Earth. Heights: LROC WAC GLD100, NASA/LRO/ASU.' },
  mercury: { tex: 'real', relief: 1.5, src: 'North is up; the prime meridian faces you; a rim, if you add one, is the equator. Heights: MESSENGER shape model (USGS), via pyshtools.' },
  venus:   { tex: 'real', relief: 1.5, src: 'North is up; the prime meridian faces you; a rim, if you add one, is the equator. Heights: Magellan radar altimetry (VenusTopo719), via pyshtools.' },
  earth:   { tex: 'real', relief: 1.5, src: 'North is up; Africa and Europe face you; a rim, if you add one, is the equator. Heights: NOAA ETOPO5, with the sea floor softened so the continents read.' },
  mars:    { tex: 'real', relief: 1.5, src: 'North is up; the prime meridian faces you; a rim, if you add one, is the equator. Heights: MOLA, NASA Mars Global Surveyor, via pyshtools.' },
  jupiter: { tex: 'bands', relief: 1.0, src: 'Cloud belts sit lower and zones higher, gently flattened at the poles; the Great Red Spot faces you. Made by rules after Juno and Voyager images.' },
  saturn:  { tex: 'bands', relief: 0.8, rim: true, src: 'The rim plays the rings, with two fine divisions; the north polar hexagon sits on top; flattened as Saturn is. Made by rules after Cassini images.' },
  uranus:  { tex: 'bands', relief: 0.6, src: 'Almost featureless, as Uranus is: faint bands and a bright southern collar. Made by rules after Voyager 2 and Keck images.' },
  neptune: { tex: 'bands', relief: 0.9, src: 'Faint bands, the Great Dark Spot facing you and two small storms. Made by rules after Voyager 2 images.' },
  pluto:   { tex: 'imagined', relief: 1.2, src: 'Made by rules after New Horizons, which saw one face: the smooth heart of Sputnik Planitia faces you, cratered highlands around it.' },
};
for (const [k, src] of Object.entries({"europa": "Ice, crossed by long double ridges, with fields of broken plates between them. Made by rules after Galileo images; the ridges follow the seed.", "io": "Fire: sunken volcanic hollows with lava lobes around them, lone block mountains and no impact craters. Made by rules after Voyager and Galileo images; the places follow the seed.", "phobos": "A small worn body with the great crater Stickney near the front, and grooves sweeping away from it. Made by rules after Mars Express images; the smaller craters follow the seed.", "unknown": "A world nobody has seen. Every seed draws its own mountains, canyons, craters, dunes, plates and polar caps."})) BODY_INFO[k] = { tex: 'imagined', relief: k === 'europa' ? 1.4 : 1.7, src };
const byRules = sh => ['pluto', 'europa', 'io', 'phobos', 'unknown'].includes(sh);
const isBody = sh => !!BODY_INFO[sh];
// three categories: walnuts (natural wrinkles), planets (moon and planets), maze (any walnut shape, or the round ball, carved with a maze)
const catOf = p => isBody(p.shape) ? 'planets' : (p.texture === 'maze' || p.shape === 'round') ? 'maze' : 'walnuts';
const CAT_SHAPES = { walnuts: ['lion','tiger','hat','heart','lantern','prince','mute','mill','arhat','buddha','eagle','three','four','twins','persian','black','butter','manchu','heartnut','peach'], planets: ['moon', 'mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto', 'europa', 'io', 'phobos', 'unknown'], maze: ['round', 'lion','tiger','hat','heart','lantern','prince','mute','mill','arhat','buddha','eagle','three','four','twins','persian','black','butter','manchu','heartnut','peach'] };
let CAT = 'walnuts';
// how each walnut naturally grows, and a clean slate for form and handwork
const SKIN_OF = { lion: 'gorge', tiger: 'dragon', hat: 'net', heart: 'dragon', lantern: 'sinew', prince: 'gorge', mute: 'net', mill: 'sinew', arhat: 'stars', buddha: 'dragon', eagle: 'dragon', three: 'net', four: 'gorge', twins: 'gorge', persian: 'shell', black: 'black', butter: 'thorn', manchu: 'sinew', heartnut: 'calm', peach: 'pits' };
const skinSet = k => WM.SKINS[k] ? { pattern: k, wrinkle: WM.SKIN_DEPTH[k], ...Object.fromEntries(Object.entries(WM.SKIN_KEYS).map(([a, b]) => [b, WM.SKINS[k][a]])) } : { pattern: 'classic', wrinkle: 2.5 };
const NEUTRAL = { mixShape: 'none', mix: 0.5, fTall: 1, fWide: 1, fThick: 1, fTip: 0, fHook: 0, fBelly: 0, fWing: 0, fSquare: 0, fFlat: 0, fRib: 0, fRibN: 5, fTwist: 0 };
const FRESH = { ...NEUTRAL, vary: 0.35, touches: [] };
const LEGACY = { ...NEUTRAL, vary: 0, pattern: 'classic', sLong: 0, touches: [] };      // what a design saved before these controls existed means
let TOUCHES = [], SEL = -1, TOOL = null;
const CLASSIC = { fired: 42, rimWidth: 3, rimHeight: 1.0, texture: 'natural' };
const SEAM = { rim: true, rimStyle: 'ridge', rimWidth: 1.6, rimHeight: 1.0, bead: 0.15, shoulder: 2.5 };       // the seam of a real walnut
const PRESETS = [
  ['月 Moon', { shape: 'moon', texture: 'real', pair: false, fired: 42, rim: false, wrinkle: 1.5 }],
  ['土星 Saturn', { shape: 'saturn', texture: 'bands', pair: false, fired: 42, rim: true, rimStyle: 'flat', rimWidth: 6, rimHeight: 1.6, bead: 0.2, shoulder: 1.2, wrinkle: 0.8 }],
  ['木星 Jupiter', { shape: 'jupiter', texture: 'bands', pair: false, fired: 42, rim: false, wrinkle: 1.0 }],
  ['Conjoined twins', { shape: 'twins', texture: 'natural', pair: false, ...FRESH, fired: 48, ...SEAM, seed: 12, ...skinSet('gorge') }],
  ['Water dragon', { shape: 'eagle', texture: 'natural', pair: false, ...FRESH, fired: 45, ...SEAM, seed: 4, ...skinSet('dragon') }],
  ['Starry arhat', { shape: 'arhat', texture: 'natural', pair: false, ...FRESH, fired: 45, ...SEAM, seed: 21, ...skinSet('stars') }],
  ['Butternut', { shape: 'butter', texture: 'natural', pair: false, ...FRESH, fired: 55, ...SEAM, rimWidth: 1.4, rimHeight: 0.8, seed: 9, ...skinSet('thorn') }],
  ['Unknown world', { shape: 'unknown', texture: 'imagined', pair: false, fired: 45, rim: false, wrinkle: 1.8, seed: 8 }],
  ['Europa', { shape: 'europa', texture: 'imagined', pair: false, fired: 45, rim: false, wrinkle: 1.4, seed: 3 }],
  ['狮子头 pair', { shape: 'lion', texture: 'natural', pair: true, fired: 42, ...SEAM, foldSize: 1, lopsided: 0.5, tilt: 0.3 }],
  ['虎头, sharp folds', { shape: 'tiger', texture: 'natural', pair: false, fired: 42, ...SEAM, wrinkle: 2.8, foldSize: 0.85 }],
  ['灯笼 maze', { shape: 'lantern', texture: 'maze', pair: false, fired: 42, rimWidth: 3, rimHeight: 1.0, spacing: 2.4, depth: 1.1 }],
  ['Brain coral', { style: 'organic', spacing: 2.5, width: 0.48, depth: 1.1, wobble: 0.18, roundness: 0.6, lopsided: 0.5 }],
  ['Clean lattice', { style: 'lattice', spacing: 2.6, width: 0.46, depth: 1.1, wobble: 0.05, roundness: 0.7, lopsided: 0.3 }],
  ['Tiger plump', { style: 'organic', spacing: 3.2, width: 0.5, depth: 1.5, wobble: 0.25, roundness: 0.95, lopsided: 1.1, tilt: 0.2 }],
  ['Fine and tight', { style: 'organic', spacing: 1.9, width: 0.44, depth: 0.8, wobble: 0.1 }],
  ['Two mazes, no rim', { route: 'two', rim: false }],
  ['八卦 oracle', { route: 'oracle', fired: 42, style: 'organic', spacing: 2.4, startSize: 4, stopSize: 3, endSize: 4 }],
];
// height maps for the moon and rocky planets live beside the page in maps/<body>.png, loaded when first needed
const MAPS = {};
function loadMap(name) {
  if (!MAPS[name]) MAPS[name] = new Promise(res => { const im = new Image(); im.onload = () => { try { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
    const x = c.getContext('2d'); x.drawImage(im, 0, 0); const px = x.getImageData(0, 0, c.width, c.height).data, d = new Uint8Array(c.width * c.height);
    for (let i = 0; i < d.length; i++) d[i] = px[i * 4]; res({ w: c.width, h: c.height, data: d }); } catch (e) { res(null); } };
    im.onerror = () => res(null); im.src = 'maps/' + name + '.png'; });
  return MAPS[name];
}
const needsMap = p => ['moon', 'mercury', 'venus', 'earth', 'mars'].includes(p.shape) && p.texture === 'real';
const read = () => ({
  seed: Math.max(1, parseInt($('seed').value) || 1), style: $('style').value, route: $('route').value, mixShape: $('mixShape').value, pattern: $('pattern').value, touches: TOUCHES.map(t => ({ ...t })), oracleLayout: $('oracleLayout').value, oracleLinks: $('oracleLinks').value, rim: $('rim').checked,
  rimStyle: $('rimStyle').value, shape: $('shape').value, texture: $('texture').value, pair: $('pair').checked, pairMode: $('pairMode').value, spareOn: $('spareOn').checked, spareSpot: $('spareSpot').value,
  fired: +$('fired').value || 45, shrink: +$('shrink').value || 0, parts: +$('parts').value, draft: +$('draft').value || 3, res: +$('res').value,
  ...Object.fromEntries(NUM.map(k => [k, +$(k).value])) });
const write = p => { if (Array.isArray(p.touches)) { TOUCHES = JSON.parse(JSON.stringify(p.touches)); SEL = -1; } for (const [k, v] of Object.entries(p)) { if (k === 'touches') continue; const e = $(k); if (!e) continue; if (e.type === 'checkbox') e.checked = v; else e.value = v; } syncOut(); };
const syncOut = () => { NUM.forEach(k => $('o_' + k).textContent = tr(fmt[k](+$(k).value))); $('rimWidth').disabled = $('rimHeight').disabled = $('bead').disabled = $('shoulder').disabled = $('rimStyle').disabled = !$('rim').checked;
  const flat = $('rimStyle').value === 'flat'; document.querySelectorAll('.flatRow').forEach(e => e.hidden = !flat);
  $('rimWidthLab').textContent = tr(flat ? 'Flat top width, fired' : 'Rim width, fired');
  for (const o of $('shape').options) o.hidden = o.disabled = !CAT_SHAPES[CAT].includes(o.value);
  for (const g of $('shape').querySelectorAll('optgroup')) g.hidden = ![...g.children].some(o => !o.disabled);
  document.querySelectorAll('#cats button').forEach(b => b.setAttribute('aria-selected', b.dataset.cat === CAT));
  document.querySelectorAll('#presets button').forEach(b => b.hidden = catOf({ shape: 'round', texture: 'maze', ...PRESETS[+b.dataset.i][1] }) !== CAT);
  const sh = $('shape').value, moon = isBody(sh), gas = ['jupiter', 'saturn', 'uranus', 'neptune'].includes(sh);
  $('textureL').hidden = CAT !== 'planets' || gas || byRules(sh);
  const allowed = CAT === 'maze' ? ['maze'] : CAT === 'walnuts' ? ['natural'] : !moon ? ['maze', 'natural'] : gas ? ['bands'] : byRules(sh) ? ['imagined'] : ['real', 'imagined'];
  for (const o of $('texture').options) o.hidden = o.disabled = !allowed.includes(o.value);
  if ($('texture').selectedOptions[0]?.disabled) $('texture').value = allowed[0];
  const tx = $('texture').value, nat = tx !== 'maze'; $('fsWrinkle').hidden = !nat; $('fsMaze').hidden = nat; $('routeL').hidden = nat;
  const orc = $('route').value === 'oracle'; $('stopsRow').hidden = orc; $('oracleBox').hidden = !orc || nat; $('oracleLinks').disabled = $('roadStops').disabled = $('oracleLayout').value === 'jiuqu'; $('endSizeL').textContent = tr(orc ? 'Trigram discs, fired' : 'End disc, fired');
  $('fsBody').hidden = moon; $('moonNote').hidden = !moon; if (moon) $('moonNote').textContent = tr(BODY_INFO[sh].src);
  $('wrLegend').textContent = tr(moon ? 'Relief' : 'Wrinkles'); $('wrLab').textContent = tr(moon ? 'Relief depth, fired' : 'Wrinkle depth, fired');
  $('fsLab').textContent = tr(moon ? (byRules(sh) ? 'Feature size' : 'Crater spacing') : 'Wrinkle size'); $('foldSize').closest('.row').hidden = moon && tx !== 'imagined' || sh === 'pluto';
  $('roundness').closest('.row').hidden = $('shape').value !== 'round';
  const grows = !moon && sh !== 'round'; $('mixBox').hidden = $('varyRow').hidden = $('fsForm').hidden = !grows; $('mix').disabled = $('mixShape').value === 'none';
  $('fRibN').disabled = $('fTwist').disabled = !(+$('fRib').value > 0);
  $('patternL').hidden = moon; $('skinMore').hidden = moon || $('pattern').value === 'classic'; handUI();
  const pr = $('pair').checked; $('pairModeL').hidden = !pr; $('similarRow').hidden = !pr || $('pairMode').value !== 'own' || !nat;
  const four = $('parts').value === '4'; for (const o of $('spareSpot').options) o.disabled = four && (o.value === 'py' || o.value === 'ny');
  if (four && $('spareSpot').selectedOptions[0].disabled) $('spareSpot').value = 'nx';
  $('spareSpotL').hidden = !$('spareOn').checked; document.querySelectorAll('.spareRow').forEach(e => e.hidden = !$('spareOn').checked); };
const spareOf = p => ({ on: p.spareOn, spot: p.spareSpot, dia: p.spareDia, top: p.spareTop, len: p.spareLen });
// the two walnuts of a pair: B is the mirror of A, or its own wrinkles/maze
const twinOpts = (p, j) => ({ ...(j === 0 ? { twin: 0 } : p.pairMode === 'mirror' ? { twin: 0, mirror: true } : { twin: 1 }), touches: (p.touches || []).filter(t => !p.pair || p.pairMode === 'mirror' ? !t.w : (t.w || 0) === j) });
let hadSaved = false;
try { const saved = JSON.parse(localStorage.getItem('wm-params') || 'null'); if (saved) { write({ ...LEGACY, ...saved, parts: 6 }); hadSaved = true; } } catch (e) {}
if (!hadSaved) write({ ...CLASSIC, ...FRESH, ...skinSet('gorge'), shape: 'lion', texture: 'natural', ...SEAM });   // first visit opens on the lion head
CAT = catOf(read());
$('parts').value = '6';
syncOut();

// ---------- three.js stage ----------
const canvas = $('view'), stage = $('vp');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); renderer.setClearColor(0x000000, 0);
renderer.setPixelRatio(Math.min(2, devicePixelRatio)); renderer.outputEncoding = THREE.sRGBEncoding; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.84;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(28, 1, 1, 2000); camera.position.set(0, 40, 175);
const controls = new THREE.OrbitControls(camera, canvas); controls.enableDamping = true;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
controls.autoRotate = !still; controls.autoRotateSpeed = 0.6;
canvas.addEventListener('pointerdown', () => controls.autoRotate = false);
scene.add(new THREE.HemisphereLight(0xfff6ea, 0x2a2622, 0.36));
const key = new THREE.DirectionalLight(0xfffaf2, 1.3); key.position.set(-95, 100, 45); scene.add(key);
const back = new THREE.DirectionalLight(0x9db4ff, 0.35); back.position.set(80, -20, -60); scene.add(back);
const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.42, metalness: 0, vertexColors: true });
const tubeMat = new THREE.MeshBasicMaterial({ color: 0x7f9fe0, toneMapped: false });   // cobalt, as in blue-and-white
const beadMat = new THREE.MeshBasicMaterial({ color: 0xf4f1ea, toneMapped: false });
let spareSeen = false;      // the funnel shows with the mold pieces, and while you adjust it
let meshes = [], results = [], result = null, view = 'porc', fittedFor = 0, paths = [];
const PAL = [[196,152,132],[138,160,184],[150,172,142],[194,178,134],[164,148,178],[132,172,170]];   // quiet, glaze-like piece colours
const CLAYS = { white: [[232, 228, 218], 0.42], jade: [[205, 219, 203], 0.26], nut: [[148, 92, 52], 0.34], black: [[52, 50, 50], 0.40] };
let CLAY = 'white', PORC = CLAYS.white[0]; const COB = [38, 74, 190];
function setClay(k, keep) { if (!CLAYS[k]) k = 'white'; CLAY = k; PORC = CLAYS[k][0]; mat.roughness = CLAYS[k][1]; document.querySelectorAll('#clays button').forEach(b => b.setAttribute('aria-pressed', b.dataset.l === k)); if (keep) { try { localStorage.setItem('wm-clay', k); } catch (e) {} paint(); } }
$('clays').addEventListener('click', e => { const b = e.target.closest('button[data-l]'); if (b) { if (view !== 'porc') view = 'porc'; setClay(b.dataset.l, true); } });
{ let k = 'white'; try { k = localStorage.getItem('wm-clay') || 'white'; } catch (e) {} setClay(k); }
const lin = c => c.map(v => (v / 255) ** 2.2);
function paint() {
  if (!meshes.length) return;
  meshes.forEach((mesh, j) => { const r = results[j];
    const col = mesh.geometry.getAttribute('color').array, F = r.indices, m = r.solMask, P0 = lin(PORC), C0 = lin(COB);
    if (view === 'parts') {
      for (let f = 0; f < F.length / 3; f++) { const c = lin(PAL[r.labels[f]]); for (let k = 0; k < 3; k++) col.set(c, F[f * 3 + k] * 3); }
    } else if (view === 'paint' && r.chips && r.design.marks.oracle) { const pc = r.design.marks.oracle.map(d => lin(hexRGB(d.color)));
      for (let i = 0; i < col.length / 3; i++) { const k = r.chips[i]; col.set(k >= 0 ? pc[k] : P0, i * 3); }
    } else for (let i = 0; i < col.length / 3; i++) { const t = view === 'sol' ? m[i] : 0; col[i * 3] = P0[0] + (C0[0] - P0[0]) * t; col[i * 3 + 1] = P0[1] + (C0[1] - P0[1]) * t; col[i * 3 + 2] = P0[2] + (C0[2] - P0[2]) * t; }
    if (r.cav && view !== 'parts') for (let i = 0; i < r.cav.length; i++) { const c = r.cav[i], t = c < 0 ? 1 / (1 + 2.6 * Math.pow(-c, 0.9)) : 1 + 0.10 * c; col[i * 3] *= t; col[i * 3 + 1] *= t * Math.pow(t, 0.06); col[i * 3 + 2] *= t * Math.pow(t, 0.12); }   // hollows gather shade
    mesh.geometry.getAttribute('color').needsUpdate = true; });
  paths.forEach(p => p.group.visible = view === 'sol');
  meshes.forEach((mesh, j) => { const ex = mesh.userData.extras; if (!ex) return; ex.dots.visible = view === 'parts';
    if (ex.spare) ex.spare.visible = view === 'parts' || spareSeen;
    if (ex.spare) ex.spare.material.color.setRGB(...(view === 'parts' ? lin(PAL[ex.piece]) : lin(PORC))); });
  meshes.forEach(mesh => { const ex = mesh.userData.extras; if (ex && ex.tags) ex.tags.visible = view === 'paint'; });
  for (const [id, v] of [['vPorc', 'porc'], ['vSol', 'sol'], ['vParts', 'parts'], ['vPaint', 'paint']]) $(id).setAttribute('aria-pressed', view === v);
}
const dotMat = new THREE.MeshBasicMaterial({ color: 0xc08a72 }), dotGeo = new THREE.SphereGeometry(0.9, 14, 10);
const hexRGB = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
// a name tag for a painted disc: a small label that floats just off the surface
function tagSprite(text) { const cv = document.createElement('canvas'), x = cv.getContext('2d'), f = '600 44px "Noto Serif SC", serif'; x.font = f;
  const w = Math.ceil(x.measureText(text).width) + 28; cv.width = w; cv.height = 64; x.font = f; x.fillStyle = 'rgba(250,248,243,0.92)'; x.fillRect(0, 0, w, 64);
  x.strokeStyle = 'rgba(40,36,30,0.55)'; x.lineWidth = 2; x.strokeRect(1, 1, w - 2, 62); x.fillStyle = '#1b1915'; x.textBaseline = 'middle'; x.fillText(text, 14, 34);
  const t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: true }));
  s.scale.set(w / 64 * 3.2, 3.2, 1); return s; }
function showExtras() {         // spare funnel (all views) and natch spots (Mold pieces view)
  const p = read();
  meshes.forEach((mesh, j) => { const r = results[j], c = mesh.userData.c, old = mesh.userData.extras;
    if (old) { mesh.remove(old.group); if (old.spare) { old.spare.geometry.dispose(); old.spare.material.dispose(); } }
    const group = new THREE.Group(), ex = { group, dots: new THREE.Group(), spare: null, piece: 0 }; group.add(ex.dots); group.position.set(-c.x, -c.y, -c.z);
    let avoid = null;
    if (p.spareOn) { const q = WM.spare(r, spareOf(p));
      if (!q.error) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(q.positions, 3)); g.setIndex(new THREE.BufferAttribute(q.indices, 1)); g.computeVertexNormals();
        ex.spare = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55, metalness: 0, transparent: true, opacity: 0.38, depthWrite: false }));   // the spare reads as a ghost; it is cut off after casting
        ex.piece = q.piece; group.add(ex.spare);
        avoid = q.axis.map(v => v * (q.reach + p.spareLen * 1.2 / (1 - p.shrink / 100))); } }
    for (const n of WM.natches(r, { offset: 12, avoid, avoidR: 16 / (1 - p.shrink / 100) })) { const d = new THREE.Mesh(dotGeo, dotMat); d.position.set(...n.onLine); ex.dots.add(d); }
    const mk = r.design.marks;
    if (mk.oracle && r.chips) { ex.tags = new THREE.Group(); group.add(ex.tags); const P = r.positions;
      mk.oracle.forEach((d, k) => { let sx = 0, sy = 0, sz = 0, n = 0; for (let i = 0; i < r.chips.length; i++) if (r.chips[i] === k) { sx += P[i * 3]; sy += P[i * 3 + 1]; sz += P[i * 3 + 2]; n++; }
        if (!n) return; const v = new THREE.Vector3(sx / n, sy / n, sz / n), out = v.clone().normalize().multiplyScalar(4.5); const tg = tagSprite(d.name); tg.position.copy(v.add(out)); ex.tags.add(tg); });
      ex.tags.visible = view === 'paint'; }
    mesh.add(group); mesh.userData.extras = ex; });
  paint();
}
function show(rs) {
  meshes.forEach(m => { scene.remove(m); m.geometry.dispose(); }); paths.forEach(p => p.tube.geometry.dispose()); paths = [];
  const gap = Math.max(...rs[0].stats.print) * 1.12;
  meshes = rs.map((r, j) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(r.positions, 3)); g.setIndex(new THREE.BufferAttribute(r.indices, 1));
    g.computeVertexNormals(); g.computeBoundingBox(); const c = new THREE.Vector3(); g.boundingBox.getCenter(c); g.translate(-c.x, -c.y, -c.z);
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(r.positions.length), 3));
    const mesh = new THREE.Mesh(g, mat); mesh.userData.c = c.clone(); const sh0 = r.design.params.shape; if (sh0 === 'round' || (isBody(sh0) && sh0 !== 'moon')) mesh.rotation.x = -Math.PI / 2; else if (sh0 !== 'moon') mesh.rotation.y = Math.PI / 2;  /* the moon: north up, near side toward you */ /* classic walnuts: tip up, seam facing you */ mesh.position.x = (j - (rs.length - 1) / 2) * gap; scene.add(mesh);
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
  const hasPaint = rs.some(r => r.chips && r.design.marks.oracle); $('vPaint').hidden = !hasPaint; if (!hasPaint && view === 'paint') view = 'porc';
  showExtras();
  if (fittedFor !== rs.length) { const L = Math.max(...rs[0].stats.print); controls.target.set(0, -L * 0.18, 0); camera.position.setLength(L * (rs.length > 1 ? 4.9 : 3.9)); controls.update(); fittedFor = rs.length; }
}
$('vPorc').onclick = () => { spareSeen = false; view = 'porc'; paint(); };
$('vSol').onclick = () => { view = 'sol'; t0 = performance.now(); paint(); };
$('vParts').onclick = () => { spareSeen = false; view = 'parts'; paint(); };
$('vPaint').onclick = () => { view = 'paint'; paint(); };
const resize = () => { const w = stage.clientWidth, h = stage.clientHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
const ro = new ResizeObserver(resize); ro.observe(stage); resize();
let t0 = performance.now();
(function loop(now) {
  controls.update();
  if (view === 'sol' && paths.length) {
    const dur = 9000, u = still ? 1 : Math.min(1, Math.max(0, (now - t0) % (dur + 1500)) / dur);
    for (const p of paths) { p.tube.geometry.setDrawRange(0, Math.ceil(u * p.segs) * p.radial * 6); p.bead.position.copy(p.curve.getPointAt(Math.min(0.9999, u))); }
  }
  if (view === 'paint') { const cw = new THREE.Vector3(), pw = new THREE.Vector3(), cp = camera.position;
    meshes.forEach(mesh => { const ex = mesh.userData.extras; if (!ex || !ex.tags) return; mesh.getWorldPosition(cw);
      ex.tags.children.forEach(t => { t.getWorldPosition(pw); const n = pw.clone().sub(cw).normalize(), v = cp.clone().sub(pw).normalize(); t.visible = n.dot(v) > 0.12; }); }); }
  renderer.render(scene, camera); requestAnimationFrame(loop);
})(performance.now());

// ---------- live generation: quick preview while dragging, full mold-safe build when you let go ----------
if (CAT !== 'planets' && read().shape !== 'round') camera.position.set(105, 48, 132);      // walnuts first show a cheek and the seam
const GEN_MAIN = `const live = new Map();
self.onmessage = async e => { const { id, params, stop } = e.data; if (stop) { const s = live.get(stop); if (s) s.cancelled = true; return; }
  const signal = { cancelled: false }; live.set(id, signal);
  try { const R = await WM.generate({ ...params, signal }, (m, f) => postMessage({ id, t: 'p', m, f }));
    const bufs = new Set(), walk = o => { if (!o || typeof o !== 'object') return; if (ArrayBuffer.isView(o)) { bufs.add(o.buffer); return; } for (const k in o) walk(o[k]); };
    walk(R); postMessage({ id, t: 'done', R }, [...bufs]); } catch (err) { postMessage({ id, t: 'err', m: String((err && err.message) || err) }); }
  live.delete(id); };`;
let genOK = typeof Worker !== 'undefined', genURL = null, genId = 0; const genW = {};      // one worker for the quick form, one for the finished form
async function genWorker(kind) { if (genW[kind]) return genW[kind];
  if (!genURL) genURL = URL.createObjectURL(new Blob([(await srcOf('wm-core')) + '\n' + GEN_MAIN], { type: 'text/javascript' }));
  if (genW[kind]) return genW[kind];
  const w = new Worker(genURL), jobs = new Map(); let alive = false;
  w.onmessage = e => { alive = true; const d = e.data, j = jobs.get(d.id); if (!j) return; if (d.t === 'p') return j.onProg(d.m, d.f); jobs.delete(d.id); d.t === 'done' ? j.res(d.R) : j.rej(new Error(d.m)); };
  w.onerror = e => { e.preventDefault?.(); w.terminate(); delete genW[kind]; if (!alive) genOK = false; const L = [...jobs.values()]; jobs.clear(); L.forEach(j => alive ? j.rej(new Error(e.message || 'the background build stopped')) : j.onPage()); };
  return genW[kind] = { w, jobs }; }
function makeForm(params, onProg, my) {      // same result as WM.generate, worked out in the background; on the page only where workers are blocked
  return new Promise(async (res, rej) => {
    const onPage = () => WM.generate({ ...params, signal: my }, onProg).then(res, rej);
    let W; try { if (!genOK) throw 0; W = await genWorker(params.fast ? 'quick' : 'fine'); } catch (e) { genOK = false; return onPage(); }
    if (my.cancelled) return rej(new Error('cancelled'));
    const id = ++genId; W.jobs.set(id, { res, rej, onPage, onProg });
    my.stop = () => { if (!W.jobs.delete(id)) return; W.w.postMessage({ stop: id }); rej(new Error('cancelled')); };
    W.w.postMessage({ id, params }); });
}
const cancelBuild = () => { if (token) { token.cancelled = true; if (token.stop) token.stop(); } };
let token = null, running = false, pendingFast = false, fullTimer = 0;
const prog = (m, f) => { $('chip').textContent = tr(m); $('prog').classList.add('on'); $('busyBar').style.width = Math.round(f * 100) + '%'; };
async function build(fast) {
  cancelBuild();
  const my = token = { cancelled: false }; running = true;
  const p = read(); if (!fast) { try { localStorage.setItem('wm-params', JSON.stringify(p)); } catch (e) {} commitHist(); }
  const bodyMap = needsMap(p) ? await loadMap(p.shape) : null;
  try {
    const n = p.pair ? 2 : 1, rs = [];
    for (let j = 0; j < n; j++) rs.push(await makeForm({ ...p, ...twinOpts(p, j), bodyMap, fast: !!fast, res: fast === 'hand' ? (n > 1 ? 80 : 110) : fast ? (n > 1 ? 40 : 48) : p.res },
      fast ? () => {} : (m, f) => prog((n > 1 ? `Walnut ${'AB'[j]}: ` : '') + m, (j + f) / n), my));
    if (my !== token) return;
    show(rs); stats(rs.map(r => r.stats), p);
    $('saveDesign').disabled = $('saveStl').disabled = fast || !dl;
    $('chip').textContent = fast ? tr(fast === 'hand' ? 'Live preview, mold check when you pause' : 'Live preview, mold check when you let go') : '';
  } catch (e) { if (e.message !== 'cancelled') $('msg').textContent = tr('Could not build this walnut: ' + e.message); }
  finally { if (my === token) { running = false; $('prog').classList.remove('on'); if (pendingFast) { pendingFast = false; build(true); } } }
}
function live() {                      // while a control moves
  clearTimeout(fullTimer);
  if (running && token && !token.full) pendingFast = true; else build(true);
  fullTimer = setTimeout(full, 700);
}
function full() { clearTimeout(fullTimer); pendingFast = false; build(false).then(() => {}); if (token) token.full = true; }
const SPAREK = ['spareDia', 'spareTop', 'spareLen'];
for (const id of ['spareOn', 'spareSpot']) $(id).addEventListener('change', () => { spareSeen = true; syncOut(); showExtras(); });
NUM.forEach(k => { if (SPAREK.includes(k)) { $(k).addEventListener('input', () => { spareSeen = true; syncOut(); showExtras(); }); return; } $(k).addEventListener('input', () => { syncOut(); live(); }); $(k).addEventListener('change', () => { clearTimeout(fullTimer); fullTimer = setTimeout(full, 250); }); });
for (const id of ['oracleLayout', 'oracleLinks', 'seed', 'style', 'route', 'rim', 'fired', 'shrink', 'parts', 'draft', 'res', 'texture', 'pair', 'pairMode', 'mixShape']) $(id).addEventListener('change', () => { syncOut(); live(); });
$('rimStyle').addEventListener('change', () => { const k = $('rimStyle').value; if (k === 'ridge') write({ rimWidth: 1.6, rimHeight: 1.0 }); else if (+$('rimWidth').value < 2) write({ rimWidth: 3, rimHeight: 1.0 }); syncOut(); live(); });
$('shape').addEventListener('change', () => { const sh = $('shape').value, was = $('shape').dataset.was || 'round';
  const walnut = s => s !== 'round' && !isBody(s);
  if (walnut(sh) && ($('pattern').value === SKIN_OF[was] || !walnut(was))) write(skinSet(SKIN_OF[sh]));      // a walnut brings its own surface, unless you chose another
  if (walnut(sh) && was === 'round') write(CLASSIC);                       // classic shapes start as natural walnuts at 42 mm
  if (sh === 'round' && was !== 'round') write({ fired: 45, rimWidth: 3, rimHeight: 0.8, texture: 'maze', rim: true });
  if (isBody(sh) && sh !== was) { const b = BODY_INFO[sh]; write({ fired: 42, texture: b.tex, wrinkle: b.relief, foldSize: 1, rim: !!b.rim,
    ...(b.rim ? { rimStyle: 'flat', rimWidth: 6, rimHeight: 1.6, bead: 0.2, shoulder: 1.2 } : {}) }); }
  if (walnut(sh) && isBody(was)) write({ ...CLASSIC, ...SEAM });
  if (sh === 'round' && isBody(was)) write({ fired: 45, rimWidth: 3, rimHeight: 0.8, bead: 0.15, shoulder: 2.5, texture: 'maze', rim: true });
  if (CAT === 'maze') write({ texture: 'maze' }); if (CAT === 'walnuts') write({ texture: 'natural' });
  $('shape').dataset.was = sh; syncOut(); live(); });
$('cats').addEventListener('click', e => { const b = e.target.closest('button[data-cat]'); if (!b || b.dataset.cat === CAT) return; setCat(b.dataset.cat); });
function setCat(c) {        // switching category starts from that category's classic piece
  CAT = c; const cur = $('shape').value;
  if (c === 'walnuts') write({ ...CLASSIC, ...FRESH, ...skinSet(SKIN_OF[cur] || 'gorge'), shape: CAT_SHAPES.walnuts.includes(cur) ? cur : 'lion', texture: 'natural', ...SEAM });
  if (c === 'maze') write({ touches: [], shape: CAT_SHAPES.walnuts.includes(cur) ? cur : 'round', texture: 'maze', rim: true, rimStyle: 'flat', fired: CAT_SHAPES.walnuts.includes(cur) ? 42 : 45, rimWidth: 3, rimHeight: 0.8, bead: 0.15, shoulder: 2.5 });
  if (c === 'planets') { const b = BODY_INFO.moon; write({ touches: [], shape: 'moon', fired: 42, texture: b.tex, wrinkle: b.relief, foldSize: 1, rim: false }); }
  $('shape').dataset.was = $('shape').value; syncOut(); live();
}
$('presets').innerHTML = PRESETS.map((p, i) => `<button data-i="${i}">${p[0]}</button>`).join('');
$('presets').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const pr = PRESETS[+b.dataset.i][1]; CAT = catOf({ shape: 'round', texture: 'maze', ...pr }); write({ ...FRESH, vary: 0, ...skinSet(SKIN_OF[pr.shape] || 'gorge'), shape: 'round', texture: 'maze', pair: false, fired: 45, rimWidth: 3, rimHeight: 0.8, rimStyle: 'flat', bead: 0.15, shoulder: 2.5, ...pr }); $('shape').dataset.was = $('shape').value; live(); });
$('gen').onclick = full;
// ---------- pattern, form and invention ----------
$('pattern').addEventListener('change', () => { const k = $('pattern').value; if (k !== 'own') write(skinSet(k)); syncOut(); live(); });
Object.values(WM.SKIN_KEYS).forEach(k => $(k).addEventListener('input', () => { if ($('pattern').value !== 'own') { $('pattern').value = 'own'; syncOut(); } }));
$('formReset').onclick = () => { write(NEUTRAL); live(); };
$('invent').onclick = () => {
  const r = Math.random, any = L => L[Math.floor(r() * L.length)], span = (a, b) => a + (b - a) * r(), some = (p, f) => r() < p ? f() : 0, seed = 1 + Math.floor(r() * 99999), W = CAT_SHAPES.walnuts;
  if (CAT === 'planets') { write({ shape: 'unknown', texture: 'imagined', rim: false, wrinkle: +span(1.3, 2.2).toFixed(2), foldSize: +span(0.75, 1.4).toFixed(2), seed, touches: [] }); }
  else { const shape = any(W), mixShape = r() < 0.7 ? any(W.filter(k => k !== shape)) : 'none', small = () => +(span(-0.45, 0.45)).toFixed(2);
    write({ ...FRESH, shape, mixShape, mix: +span(0.25, 0.65).toFixed(2), vary: 0.7, seed, fTall: +span(0.92, 1.12).toFixed(2), fThick: +span(0.9, 1.1).toFixed(2), fTip: some(0.4, small), fHook: some(0.25, small), fBelly: some(0.5, small), fWing: some(0.25, () => +span(0.2, 0.7).toFixed(2)), fRib: some(0.2, () => +span(0.3, 0.8).toFixed(2)), fRibN: 3 + Math.floor(r() * 6), fTwist: some(0.4, small) });
    if (CAT === 'walnuts') { const ks = Object.keys(WM.SKINS), a = any(ks), b = any(ks), t = span(0, 0.6), o = { pattern: 'own', texture: 'natural', wrinkle: +(WM.SKIN_DEPTH[a] * (1 - t) + WM.SKIN_DEPTH[b] * t).toFixed(2), foldSize: +span(0.8, 1.3).toFixed(2) };
      for (const [k, id] of Object.entries(WM.SKIN_KEYS)) o[id] = +Math.min(1, Math.max(0, WM.SKINS[a][k] * (1 - t) + WM.SKINS[b][k] * t + span(-0.1, 0.1))).toFixed(2); write(o); }
    else write({ style: r() < 0.75 ? 'organic' : 'lattice', spacing: +span(2, 3.3).toFixed(2), width: +span(0.42, 0.5).toFixed(2), depth: +span(0.8, 1.5).toFixed(2), wobble: +span(0, 0.3).toFixed(2), fired: 42 }); }
  $('shape').dataset.was = $('shape').value; syncOut(); live(); };
// ---------- work by hand on one spot ----------
// a touch is kept as directions from the heart of the form, sizes in fired mm: see applyTouches in the core
const TOOL_SET = { press: [5, 1.6], pull: [4, 1.4], pinch: [4.5, 1.2], flat: [5, 1.0], knife: [0.9, 0.8], crater: [4, 1.1], deepen: [6, 1.2], rub: [6, 1.4] };
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
const ring = new THREE.LineLoop(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(49 * 3), 3)), new THREE.LineBasicMaterial({ color: 0xc0563a, toneMapped: false, depthTest: false, transparent: true })); ring.visible = false; ring.renderOrder = 9; ring.frustumCulled = false; scene.add(ring);
function spotAt(e) {        // which walnut, and which direction from its heart, lies under the pointer
  const b = canvas.getBoundingClientRect(); ndc.set((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2); ray.setFromCamera(ndc, camera);
  const h = ray.intersectObjects(meshes, false)[0]; if (!h) return null; const j = meshes.indexOf(h.object), v = h.object.worldToLocal(h.point.clone()).add(h.object.userData.c), mir = j === 1 && $('pairMode').value === 'mirror';
  const n = v.clone().normalize(); return { j: mir ? 0 : j, dir: [+(mir ? -n.x : n.x).toFixed(4), +n.y.toFixed(4), +n.z.toFixed(4)], point: h.point, out: n.transformDirection(h.object.matrixWorld) }; }
function ringAt(s) { ring.visible = !!s; if (!s) return; const R = +$('handR').value / (1 - (+$('shrink').value || 0) / 100) * (TOOL === 'knife' ? 0.5 : 1), a = new THREE.Vector3(0, 1, 0).cross(s.out); if (a.lengthSq() < 1e-4) a.set(1, 0, 0); a.normalize(); const b = s.out.clone().cross(a), P = ring.geometry.attributes.position;
  for (let i = 0; i < 49; i++) { const t = i / 48 * Math.PI * 2; P.setXYZ(i, ...['x', 'y', 'z'].map(k => s.point[k] + s.out[k] * 0.5 + (a[k] * Math.cos(t) + b[k] * Math.sin(t)) * R)); } P.needsUpdate = true; }
function handUI() {
  document.querySelectorAll('#toolset button').forEach(b => b.setAttribute('aria-pressed', b.dataset.t === TOOL)); $('vp').classList.toggle('tool', !!TOOL);
  const cur = TOUCHES[SEL], t = cur ? cur.t : TOOL; $('handBox').hidden = !t; $('handA').closest('.row').hidden = !(t === 'pinch' || t === 'knife' && (!cur || cur.pts.length === 1));
  $('handHint').textContent = tr(TOOL === 'knife' ? 'Draw the line on the form with the pointer. Drag beside the form to turn. Esc to stop.' : TOOL ? 'Click the form to place it. Drag to turn. Esc to stop.' : cur ? 'Adjust the chosen touch with the sliders, or pick a tool to add another.' : 'Pick a tool, then click the walnut where you want it.');
  $('o_handR').textContent = tr((+$('handR').value).toFixed(1) + ' mm'); $('o_handM').textContent = tr((+$('handM').value).toFixed(2) + ' mm'); $('o_handA').textContent = $('handA').value + '°';
  const box = $('touchList'), pr = $('pair').checked && $('pairMode').value === 'own'; box.textContent = '';
  TOUCHES.forEach((q, i) => { const s = document.createElement('span'), b = document.createElement('button'), d = document.createElement('button'), nm = document.querySelector(`#toolset button[data-t="${q.t}"]`); b.type = d.type = 'button';
    b.textContent = (i + 1) + ' ' + (nm ? nm.textContent : q.t) + (pr ? ' ' + 'AB'[q.w || 0] : ''); b.setAttribute('aria-pressed', i === SEL); b.onclick = () => { SEL = SEL === i ? -1 : i; if (SEL >= 0) { TOOL = null; ring.visible = false; $('handR').value = q.r; $('handM').value = q.m; $('handA').value = q.a || 0; } handUI(); };
    d.textContent = '×'; d.setAttribute('aria-label', 'Remove ' + b.textContent); d.onclick = () => { commitHist(); TOUCHES.splice(i, 1); SEL = -1; handDone(); }; s.append(b, d); box.append(s); });
  $('touchClear').hidden = !TOUCHES.length; }
let handTimer = 0;
function handDone() { commitHist(); handUI(); setHdLabel(); clearTimeout(handTimer); handTimer = setTimeout(() => { clearTimeout(fullTimer); pendingFast = false; build('hand'); fullTimer = setTimeout(full, 3000); }, 60); }
const pickTool = t => { TOOL = TOOL === t ? null : t; SEL = -1; ring.visible = false; controls.autoRotate = false; if (TOOL) { const [r, m] = TOOL_SET[TOOL]; $('handR').value = r; $('handM').value = m; } handUI(); };
$('toolset').addEventListener('click', e => { const b = e.target.closest('button[data-t]'); if (b) pickTool(b.dataset.t); });
$('touchClear').onclick = () => { commitHist(); TOUCHES = []; SEL = -1; handDone(); };
for (const id of ['handR', 'handM', 'handA']) $(id).addEventListener('input', () => { const c = TOUCHES[SEL], out = $('o_' + id); if (id === 'handA') out.textContent = $(id).value + '°'; else out.textContent = tr((+$(id).value).toFixed(id === 'handR' ? 1 : 2) + ' mm'); if (c) { c[{ handR: 'r', handM: 'm', handA: 'a' }[id]] = +$(id).value; clearTimeout(handTimer); handTimer = setTimeout(handDone, 220); } });
function addTouch(pts, w) { commitHist(); if (TOUCHES.length >= 80) return; TOUCHES.push({ t: TOOL, pts, r: +$('handR').value, m: +$('handM').value, a: +$('handA').value, w }); handDone(); }
let down = null, hoverQ = 0;
stage.addEventListener('pointerdown', e => { if (!TOOL || hdToken || e.target !== canvas || e.button) return; const s = spotAt(e); down = { x: e.clientX, y: e.clientY, s, id: e.pointerId, line: TOOL === 'knife' && s ? [s] : null }; if (down.line) { controls.enabled = false; } }, true);
window.addEventListener('pointermove', e => { if (!TOOL || e.target !== canvas && !down) { if (ring.visible) ring.visible = false; return; } if (hoverQ) return; hoverQ = requestAnimationFrame(() => { hoverQ = 0; if (!TOOL) return; const s = down && !down.line ? null : spotAt(e); ringAt(s);
  if (down && down.line && s && s.j === down.line[0].j) { const l = down.line[down.line.length - 1].dir; if (Math.hypot(...l.map((v, i) => v - s.dir[i])) > 0.045 && down.line.length < 90) down.line.push(s); } }); });
window.addEventListener('pointerup', e => { if (!down) return; const d = down; down = null; controls.enabled = true; if (!TOOL || !d.s) return;
  if (d.line) addTouch(d.line.map(s => s.dir), d.line[0].j); else if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6) addTouch([d.s.dir], d.s.j); });
window.addEventListener('pointercancel', () => { down = null; controls.enabled = true; });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && TOOL) pickTool(TOOL); });
// ---------- undo / redo ----------
let hist = [], hpos = -1, histMuted = false;
function commitHist() { if (histMuted) return; const cur = JSON.stringify(read()); if (hist[hpos] === cur) return; hist = hist.slice(0, hpos + 1); hist.push(cur); if (hist.length > 80) hist.shift(); hpos = hist.length - 1; histBtns(); }
function histBtns() { $('undo').disabled = hpos <= 0; $('redo').disabled = hpos >= hist.length - 1; }
function histGo(d) { const t = hpos + d; if (t < 0 || t >= hist.length) return; hpos = t; histMuted = true; write({ ...LEGACY, ...JSON.parse(hist[hpos]), parts: 6 }); CAT = catOf(read()); $('shape').dataset.was = $('shape').value; syncOut(); histBtns(); live(); setTimeout(() => histMuted = false, 900); }
$('undo').onclick = () => histGo(-1); $('redo').onclick = () => histGo(1);
document.addEventListener('keydown', e => { if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== 'z') return; if (/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName) && document.activeElement.type !== 'range' && document.activeElement.type !== 'checkbox') return; e.preventDefault(); histGo(e.shiftKey ? 1 : -1); });
// ---------- library (kept in this browser) ----------
const LIBK = 'wm-library';
let libGone = [];      // designs just removed, for ten seconds
const libLoad = () => { try { return JSON.parse(localStorage.getItem(LIBK) || '[]'); } catch (e) { return []; } };
const libStore = L => { try { localStorage.setItem(LIBK, JSON.stringify(L)); return true; } catch (e) { return false; } };
function libRender() { const L = libLoad(), box = $('lib'); box.textContent = '';
  $('libNote').textContent = tr(L.length ? 'Kept in this browser. Click one to bring it back.' : 'Nothing saved yet. "Save to library" keeps the current design here, in this browser.');
  for (const it of L) { const b = document.createElement('div'); b.className = 'card'; b.tabIndex = 0; b.setAttribute('role', 'button');
    const im = document.createElement('img'); im.alt = ''; if (/^data:image\/jpeg;base64,/.test(it.thumb)) im.src = it.thumb;
    const t = document.createElement('span'); t.textContent = it.name; const del = document.createElement('button'); del.className = 'del'; del.textContent = '×'; del.title = tr('Remove from library');
    del.onclick = e => { e.stopPropagation(); const all = libLoad(), at = all.findIndex(x => x.id === it.id); if (at < 0) return; if (!libStore(all.filter(x => x.id !== it.id))) return;
      const g = { it: all[at], at }; libGone.push(g); setTimeout(() => { if (libGone.includes(g)) { libGone = libGone.filter(x => x !== g); libUndoBar(); } }, 10000); libRender(); $('libUndo')?.focus(); };
    const open = () => { write({ ...LEGACY, ...it.params, parts: 6 }); CAT = catOf(read()); $('shape').dataset.was = $('shape').value; syncOut(); live(); };
    b.onclick = open; b.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } };
    b.append(im, t, del); box.append(b); }
  libUndoBar(); }
function libUndoBar() { let bar = $('libGone'); if (!libGone.length) { bar?.remove(); return; }
  if (!bar) { bar = document.createElement('p'); bar.id = 'libGone'; bar.className = 'note'; bar.setAttribute('role', 'status'); const t = document.createElement('span'), b = document.createElement('button'); b.type = 'button'; b.className = 'link'; b.id = 'libUndo'; bar.append(t, ' ', b); $('libNote').after(bar);
    b.onclick = () => { const g = libGone.pop(); if (!g) return; const L = libLoad(); L.splice(Math.min(g.at, L.length), 0, g.it); if (!libStore(L)) libGone.push(g); libRender(); }; }
  bar.firstChild.textContent = tr('Removed from the library:') + ' ' + libGone[libGone.length - 1].it.name; $('libUndo').textContent = tr('Undo'); }
$('libSave').onclick = () => {
  const p = read(); renderer.render(scene, camera);
  const c = document.createElement('canvas'); c.width = 240; c.height = 180; const x = c.getContext('2d'), src = renderer.domElement; x.fillStyle = getComputedStyle(document.body).getPropertyValue('--stage').trim() || '#1d1c1a'; x.fillRect(0, 0, 240, 180); const _s = src, sw = src.width, sh = src.height, side = Math.min(sw, sh * 4 / 3);
  x.drawImage(src, (sw - side) / 2, (sh - side * 0.75) / 2, side, side * 0.75, 0, 0, 240, 180);
  const name = (p.shape === 'round' ? 'Maze' : SHAPE_NAME[p.shape].split(' ')[0]) + (p.texture === 'natural' && p.shape === 'round' ? ' natural' : '') + ' #' + p.seed + (p.pair ? (p.pairMode === 'mirror' ? ' mirror pair' : ' pair') : '');
  const L = libLoad(); L.unshift({ id: Date.now().toString(36), name, params: p, thumb: c.toDataURL('image/jpeg', 0.8), at: new Date().toISOString() });
  if (!libStore(L.slice(0, 60))) { $('libNote').textContent = tr('This browser would not keep it (storage full or blocked).'); return; }
  libRender(); $('libSave').textContent = tr('Saved'); setTimeout(() => $('libSave').textContent = tr('Save to library'), 1200); };
libRender();
$('newMaze').onclick = () => { $('seed').value = 1 + Math.floor(Math.random() * 99999); live(); };
$('shape').dataset.was = $('shape').value; syncOut();
let lastStats = null;
function stats(ss, p) {
  const s = ss[0], fast = s.fast, bad = ss.reduce((t, x) => t + x.badFaces, 0), safe = !fast && bad === 0;
  const route = s.marks.steps ?? (s.marks.top ? (s.marks.top.steps + ' + ' + s.marks.bottom.steps) : null);
  const items = [
    [s.fired.map(v => v.toFixed(1)).join(' × '), 'mm fired' + (ss.length > 1 ? ', walnut A' : ''), ''],
    [fast ? '…' : Math.round(Math.min(...ss.map(x => x.reliefKept)) * 100) + '%', (isBody(p.shape) && p.texture !== 'maze' ? 'relief' : p.texture === 'natural' ? 'wrinkle' : 'groove') + ' depth kept', ''],
    [fast ? '…' : Math.min(...ss.map(x => x.minDraft)).toFixed(1) + '°', 'min. draft', ''],
    [fast ? 'Preview' : safe ? 'Mold-safe' : bad + ' faces', p.parts + ' pieces' + (ss.length > 1 ? ', both' : ''), fast ? '' : safe ? 'good' : 'bad'],
    s.oracle && s.linksAsked ? [s.links + (s.links < s.linksAsked ? ' of ' + s.linksAsked : ''), 'links', s.links < s.linksAsked ? 'bad' : ''] : null,
    s.oracle && p.roadStops ? [String(s.roadStops), 'discs on the roads', ''] : null,
    s.marks.oracle ? [String(s.marks.oracle.length), 'discs to paint', ''] : null,
    s.oracleFailed ? ['Oracle', 'did not fit, plain route', 'bad'] : null,
    s.stopsAsked && p.texture === 'maze' && !s.marks.oracle ? [s.stops + (s.stops < s.stopsAsked ? ' of ' + s.stopsAsked : ''), s.stops < s.stopsAsked ? 'stops fit' : 'stops on the route', s.stops < s.stopsAsked ? 'bad' : ''] : null,
    route != null ? [String(route) + (ss.length > 1 ? ' / ' + (ss[1].marks.steps ?? '') : ''), 'route steps', ''] : [SHAPE_NAME[p.shape].split(' ')[0], ss.length > 1 ? 'matched pair' : 'shape', ''],
  ].filter(Boolean);
  if (LANG === 'zh') items.forEach(it => { it[0] = tr(it[0]); it[1] = tr(it[1]); if (it[1] === 'shape' || it[1] === '形状') it[0] = it[0]; });
  lastStats = [ss, p];
  $('stats').innerHTML = items.map(([b, t, c]) => `<div class="stat ${c}"><b>${b}</b><span>${t}</span></div>`).join('');
}

// ---------- saving ----------
// Inside Claude the page saves through the downloads capability; elsewhere (GitHub Pages, a local file) through a normal browser download.
const browserSave = { save: async ({ filename, data }) => { const blob = data instanceof Blob ? data : new Blob([data]); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 10000); return { status: 'saved' }; } };
let dl = window.claude?.use ? null : browserSave;
(async () => { if (window.claude?.use) { try { dl = await window.claude.use('downloads'); } catch (e) { dl = null; } }
  if (result && !result.stats.fast) $('saveDesign').disabled = $('saveStl').disabled = !dl;
  if (!dl) $('msg').textContent = tr('Saving files is not available in this view.'); setTimeout(setHdLabel, 0); })();
const tag = () => { const p = result.design.params; return (p.shape === 'round' ? '' : p.shape + '_') + (p.texture === 'natural' ? 'natural' : p.style) + `_seed${p.seed}_${p.parts}pc_${p.fired}mm` + (results.length > 1 ? '_pair' : ''); };
async function save(name, data) {
  if (!dl || !result) return; $('msg').textContent = tr('Saving ' + name + '…');
  try { await dl.save({ filename: name, data }); $('msg').textContent = tr('Saved ' + name + '.'); }
  catch (e) { $('msg').textContent = tr(e.code === 'declined' ? 'Save cancelled.' : 'Could not save (' + (e.code || 'error') + ').'); }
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
  let spm = null;
  if (H.spare) { const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(H.spare.P, 3)); sg.setIndex(new THREE.BufferAttribute(H.spare.F, 1)); sg.computeVertexNormals();
    spm = new THREE.Mesh(sg, new THREE.MeshLambertMaterial({ color: 0xffffff })); m.add(spm); }
  const nd = new THREE.Group(); m.add(nd); const ng = new THREE.SphereGeometry(1.6, 16, 12), nmat = new THREE.MeshBasicMaterial({ color: 0xd8342a });
  for (const n of H.natch) { const d = new THREE.Mesh(ng, nmat); d.position.set(...n.pos); d.userData = n; nd.add(d); }
  nd.visible = false;
  for (const a of solution) { const pts = []; for (let i = 0; i < a.length; i += 9) pts.push(new THREE.Vector3(a[i], a[i + 1], a[i + 2]));
    pts.push(new THREE.Vector3(a[a.length - 3], a[a.length - 2], a[a.length - 1]));
    tubes.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length * 2, 0.3, 6, false), new THREE.MeshBasicMaterial({ color: 0xff9a10 }))); }
  const lin = v => (v / 255) ** 2.2, PC = [232, 228, 218].map(lin), CB = [38, 74, 190].map(lin), GR = [219, 219, 214].map(lin);
  const paintWith = fn => { for (let f = 0; f < nf; f++) for (let q = 0; q < 3; q++) col.set(fn(f, F[f * 3 + q]), (f * 3 + q) * 3); g.attributes.color.needsUpdate = true; };
  const ext2 = Math.max(ext.x, ext.y, ext.z) * (H.natch.length || H.spare ? 0.95 : 0.6); cam.left = cam.bottom = -ext2; cam.right = cam.top = ext2; cam.updateProjectionMatrix();
  const shot = (d, up = [0, 0, 1], natchFor = -1) => { const v = new THREE.Vector3(...d).normalize(); cam.position.copy(v.multiplyScalar(300)); cam.up.set(...up); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
    nd.children.forEach(o => o.visible = natchFor >= 0 && o.userData.pieces.includes(natchFor)); nd.visible = natchFor >= 0; gl.render(scene, cam);
    const cv = document.createElement('canvas'); cv.width = cv.height = S; const x = cv.getContext('2d'); x.drawImage(gl.domElement, 0, 0);
    if (natchFor >= 0) { x.font = '600 17px Figtree, system-ui, sans-serif'; x.fillStyle = '#b3241c';
      for (const o of nd.children) if (o.visible) { const w = new THREE.Vector3(); o.getWorldPosition(w); w.project(cam); x.fillText(o.userData.id, (w.x + 1) / 2 * S + 6, (1 - w.y) / 2 * S - 6); } }
    return cv; };
  const upFor = d => Math.abs(d[2]) > 0.5 ? [0, 1, 0] : [0, 0, 1];
  const panels = [];
  const label = (cv, t, sub) => { const x = cv.getContext('2d'); x.fillStyle = '#282828'; x.font = '600 28px Figtree, system-ui, sans-serif'; x.fillText(t, 18, 40); if (sub) { x.font = '20px Figtree, system-ui, sans-serif'; x.fillStyle = '#555'; x.fillText(sub, 18, 68); } return cv; };
  H.labels.forEach((t, k) => { const cc = H.cols[k].map(lin).map(v => Math.min(1, v * 1.15)); paintWith(f => lab[f] === k ? cc : GR);
    if (spm) spm.material.color.setRGB(...(H.spare.piece === k ? cc : GR));
    panels.push(label(shot(H.pullDirs[k], upFor(H.pullDirs[k]), k), t, 'seen from the pull direction' + (H.spare && H.spare.piece === k ? ', holds the spare' : ''))); });
  if (spm) spm.material.color.setRGB(...PC);
  const D34 = [0.55, -0.72, 0.42];
  paintWith(() => PC); panels.push(label(shot(D34), 'Finished form')); const preview = [shot([0, -1, 0.0001]), shot(D34), shot([0, 0, 1], [0, 1, 0])];
  if (solution.length) {
    paintWith((f, v) => { const t = solMask[v]; return [0, 1, 2].map(i => PC[i] + (CB[i] - PC[i]) * t); }); tubes.visible = true;
    panels.push(label(shot([0.35, -0.6, 0.75]), 'Solution, top half', 'blue groove, orange route'));
    panels.push(label(shot([-0.35, 0.6, -0.75], [0, 0, 1]), 'Solution, bottom half', 'blue groove, orange route'));
    tubes.visible = false;
    const chips = H.coarse.chips, OR = H.marks.oracle;
    if (chips && OR) {   // painting key: each disc in its colour, with its name, seen from above and from below
      const cols = OR.map(d => hexRGB(d.color).map(lin)), cen = OR.map(() => [0, 0, 0, 0]);
      for (let v = 0; v < chips.length; v++) { const k = chips[v]; if (k >= 0) { cen[k][0] += P[v * 3]; cen[k][1] += P[v * 3 + 1]; cen[k][2] += P[v * 3 + 2]; cen[k][3]++; } }
      paintWith((f, v) => chips[v] >= 0 ? cols[chips[v]] : PC);
      const tagged = (cv, front) => { const x = cv.getContext('2d'); m.updateMatrixWorld();
        OR.forEach((d, k) => { const q = cen[k]; if (!q[3]) return; const w = new THREE.Vector3(q[0] / q[3], q[1] / q[3], q[2] / q[3]); const nz = w.clone().sub(c);
          w.applyMatrix4(m.matrixWorld); const facing = nz.normalize().dot(cam.position.clone().normalize()); if (facing < 0.15) return; w.project(cam);
          const px = (w.x + 1) / 2 * S, py = (1 - w.y) / 2 * S; x.font = '600 22px "Noto Serif SC", serif'; const tw = x.measureText(d.name).width;
          x.fillStyle = 'rgba(250,248,243,0.9)'; x.fillRect(px + 9, py - 30, tw + 12, 28); x.strokeStyle = '#555'; x.lineWidth = 1; x.strokeRect(px + 9, py - 30, tw + 12, 28);
          x.beginPath(); x.moveTo(px, py); x.lineTo(px + 9, py - 16); x.stroke(); x.fillStyle = '#1b1915'; x.fillText(d.name, px + 15, py - 9); });
        return cv; };
      panels.push(label(tagged(shot([0.12, -0.25, 1], [0, 1, 0])), 'Painting key, top half', 'each disc in its glaze colour'));
      panels.push(label(tagged(shot([0.12, 0.25, -1], [0, 1, 0])), 'Painting key, bottom half', 'seen from below'));
      paintWith(() => PC);
    }
  } else {
    panels.push(label(shot([0, 0, 1], [0, 1, 0]), 'Face', 'seam all round, tip up'));
    panels.push(label(shot([1, 0, 0.0001], [0, 1, 0]), 'Side', 'seam edge-on'));
  }
  // notes
  const notes = document.createElement('canvas'); notes.width = notes.height = S; const x = notes.getContext('2d');
  x.fillStyle = '#f6f6f3'; x.fillRect(0, 0, S, S); x.fillStyle = '#1e1e1e';
  const p = H.design.params, st = H.stats, mk = H.marks, az = v => Math.round(Math.atan2(v[1], v[0]) * 180 / Math.PI) + '°';
  const title = (isBody(p.shape) ? SHAPE_NAME[p.shape].toUpperCase() + (p.texture === 'imagined' && !byRules(p.shape) ? ', IMAGINED' : '') : (p.shape && p.shape !== 'round' ? SHAPE_NAME[p.shape].toUpperCase() : 'WALNUT') + (p.texture === 'natural' ? '' : ' MAZE')) + (H.pairTag ? '  ' + H.pairTag : '');
  const L = [title, `seed ${p.seed}, ${p.texture === 'natural' ? 'natural wrinkles' : p.style + ' maze'}, ${p.parts}-part slip mold`, '', `Shrinkage ${p.shrink}%`,
    `Print ${st.print.map(v => v.toFixed(1)).join(' × ')} mm`, `Fired ≈ ${st.fired.map(v => v.toFixed(1)).join(' × ')} mm`,
    !p.rim ? 'No rim' : p.rimStyle === 'flat' ? `Rim: flat ${p.rimWidth} mm, ${p.rimHeight} mm high, bead ${p.bead} mm${p.parts === 4 ? ' (4° crown)' : ''}` : p.rimStyle === 'ridge' ? `Seam: a thin natural ridge, about ${p.rimWidth} mm wide, ${p.rimHeight} mm high` : `Rim: round, ${p.rimWidth} mm wide, ${p.rimHeight} mm high`,
    `Min. draft ${st.minDraft.toFixed(1)}°, ${isBody(p.shape) ? "relief" : p.texture === "natural" ? "wrinkle" : "groove"} depth kept ${Math.round(st.kept * 100)}%`,
    `${(st.triangles / 1e6).toFixed(2)}M triangles; ${st.blocked} of ${(st.tested / 1e6).toFixed(2)}M pull paths blocked`, ''];
  if (mk.oracle) {}
  else if (mk.entry) L.push(`Start disc Ø ${p.startSize} mm (top) at ${az(mk.entry)}`, `Tunnel under the rim at ${az(mk.tunnel)}`, '   carve by hand at leather-hard', `End disc Ø ${p.endSize} mm (bottom) at ${az(mk.exit)}`);
  if (mk.oracle) { const OR = mk.oracle, named = OR.filter(d => d.kind !== 'way'), LAY = { fuxi: '先天八卦 Fu Xi oracle', kingwen: '后天八卦 King Wen, one road through the year', wuxing: '五行 five elements', jiuqu: '九曲 nine stars' };
    L.push(`${LAY[mk.layout] || 'Oracle'}: ${OR.length} discs to paint, see the painting key`);
    for (let i = 0; i < named.length; i += 4) L.push('   ' + named.slice(i, i + 4).map(d => `${d.name} ${az(d.dir)}${d.dir[2] > 0 ? '↑' : '↓'}`).join(', '));
    if (OR.length > named.length) L.push(`   plus ${OR.length - named.length} plain discs on the roads`);
    L.push(`Disc floors: start Ø ${p.startSize}, stops Ø ${p.stopSize}, endings Ø ${p.endSize} mm fired`, (mk.tunnels || []).length ? `Tunnel${mk.tunnels.length > 1 ? 's' : ''} under the rim at ${mk.tunnels.map(az).join(', ')}; carve by hand at leather-hard` : mk.tunnel ? `Tunnel under the rim at ${az(mk.tunnel)}; carve by hand at leather-hard` : ''); }
  if (mk.stops?.length) L.push(`Stops: ${mk.stops.length} discs Ø ${p.stopSize} mm, evenly along the route`);
  else if (mk.top) L.push('Two mazes, entry and exit of each at the rim');
  else if (isBody(p.shape)) L.push(p.shape === 'moon' ? 'Lunar north toward +Y; near side faces +Z' : 'North toward +Z; the rim plane is the equator', p.texture === 'imagined' && !byRules(p.shape) ? 'Imagined craters and plains' : (p.texture === 'real' ? 'Real heights' : 'Made by rules'), `Relief ${p.wrinkle} mm fired` + (p.texture === 'real' ? ` (heights: ${{ moon: 'LRO/LROC GLD100', mercury: 'MESSENGER', venus: 'Magellan', earth: 'NOAA ETOPO5', mars: 'MOLA' }[p.shape]})` : ''));
  else L.push(`Tip (尖) toward +Y, seam in the XY plane`, `Wrinkle depth ${p.wrinkle} mm fired`);
  L.push('(angle from +X toward +Y)', '');
  if (p.touches && p.touches.length) L.push(`${p.touches.length} place${p.touches.length > 1 ? 's' : ''} worked by hand (in the design file)`);
  if (H.spare) L.push(`Spare: Ø ${p.spare.dia} mm opening, ${p.spare.top} mm funnel, on the rim`, `   in piece ${H.names[H.spare.piece][0]}; it is part of the master`); else L.push('Spare: none modelled, add it in the mold');
  L.push(`Natches: ${H.natch.length} red spots, N1–N${H.natch.length}, 12 mm out`, '   from the parting line (fired), 2 per face');
  L.forEach((t, i) => { x.font = i === 0 ? '700 26px Figtree, system-ui, sans-serif' : '19px Figtree, system-ui, sans-serif'; x.fillText(t, 24, 44 + i * 30); });
  panels.push(notes);
  const cols = Math.ceil(panels.length / 2), sheet = document.createElement('canvas'); sheet.width = S * cols; sheet.height = S * 2;
  const sx = sheet.getContext('2d'); sx.fillStyle = '#ececea'; sx.fillRect(0, 0, sheet.width, sheet.height);
  panels.forEach((cv, i) => sx.drawImage(cv, (i % cols) * S, Math.floor(i / cols) * S));
  const pv = document.createElement('canvas'); pv.width = S * 3; pv.height = S; preview.forEach((cv, i) => pv.getContext('2d').drawImage(cv, i * S, 0));
  g.dispose(); tubes.children.forEach(t => t.geometry.dispose()); gl.dispose(); gl.forceContextLoss();
  return [sheet, pv];
}
// The HD build runs in a background worker so the page stays responsive; if this browser or view
// won't start one, it runs on the page as before.
let workerOK = typeof Worker !== 'undefined', workerURL = null;
const srcOf = async id => { const el = document.getElementById(id); if (el.textContent.trim()) return el.textContent; return (await fetch(el.src)).text(); };
const WORKER_MAIN = `WMHD.WM = WM;
self.onmessage = async e => { try {
  const H = await WMHD.build(e.data, (m, f) => postMessage({ t: 'p', m, f }), {});
  const bufs = new Set(), walk = o => { if (!o || typeof o !== 'object') return; if (ArrayBuffer.isView(o)) { bufs.add(o.buffer); return; } for (const k in o) walk(o[k]); };
  walk(H.files); walk(H.coarse); walk(H.spare); postMessage({ t: 'done', H }, [...bufs]);
} catch (err) { postMessage({ t: 'err', m: String((err && err.message) || err) }); } };`;
async function makeWorker() { if (!workerURL) { const code = (await srcOf('wm-core')) + '\n' + (await srcOf('wm-hd')) + '\n' + WORKER_MAIN; workerURL = URL.createObjectURL(new Blob([code], { type: 'text/javascript' })); } return new Worker(workerURL); }
function runHD(params, onProg, tok) {
  return new Promise(async (res, rej) => {
    const onPage = () => WMHD.build(params, onProg, tok).then(res, rej);
    let w; try { if (!workerOK) throw new Error('no worker'); w = await makeWorker(); } catch (e) { workerOK = false; return onPage(); }
    let started = false; const iv = setInterval(() => { if (tok.cancelled) { clearInterval(iv); w.terminate(); rej(new Error('cancelled')); } }, 200);
    w.onmessage = e => { started = true; const d = e.data; if (d.t === 'p') return onProg(d.m, d.f); clearInterval(iv); w.terminate(); d.t === 'done' ? res(d.H) : rej(new Error(d.m)); };
    w.onerror = e => { e.preventDefault?.(); clearInterval(iv); w.terminate(); if (!started) { workerOK = false; onPage(); } else rej(new Error(e.message || 'the background build stopped')); };
    w.postMessage(params);
  });
}
const pngOf = cv => new Promise(res => cv.toBlob(b => b.arrayBuffer().then(a => res(new Uint8Array(a))), 'image/png'));
async function saveHD() {
  if (!hdZip) return;
  try { await dl.save({ filename: hdZip.name, data: hdZip.blob }); hdOut.textContent = (LANG === 'zh' ? '已保存 ' + hdZip.name + '。' : 'Saved ' + hdZip.name + '. ') + hdZip.summary; }
  catch (e) { hdOut.textContent = LANG === 'zh' ? (e.code === 'declined' ? '已取消保存。' : '无法保存（' + (e.code || 'error') + '）。') + '再按一次按钮重试。' : (e.code === 'declined' ? 'Save cancelled. ' : 'Could not save (' + (e.code || 'error') + '). ') + 'Press the button to try again.'; }
}
hdBtn.onclick = async () => {
  if (hdToken) { hdToken.cancelled = true; return; }
  const p = read(), key = JSON.stringify(p);
  if (hdZip && hdKey === key) return saveHD();
  cancelBuild(); clearTimeout(fullTimer);
  hdToken = { cancelled: false }; const my = hdToken; hdZip = null; lockPanel(true);
  hdBtn.textContent = tr('Cancel HD build'); hdBtn.classList.remove('primary');
  const t0 = performance.now();
  try {
    const n = p.pair ? 2 : 1, entries = {}, sums = []; let allSafe = true, zipName = '';
    for (let j = 0; j < n; j++) {
      const who = n > 1 ? `Walnut ${'AB'[j]}: ` : '', f0 = j / n;
      const H = await runHD({ ...p, ...twinOpts(p, j), pairTwin: j, spare: spareOf(p), ...(needsMap(p) ? { bodyMap: await loadMap(p.shape) } : {}) }, (m, f) => { const t = who + m.replace(/^HD: /, ''); prog('HD ' + t, f0 + f * 0.9 / n); hdOut.textContent = tr(t + '…'); }, my);
      H.pullDirs = H.NP === 6 ? [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]] : [[0,0,1],[0,0,-1],[1,0,0],[-1,0,0]];
      H.pairTag = n > 1 ? 'walnut ' + 'AB'[j] + ' of the pair' : '';
      prog('HD ' + who + 'drawing the guide sheet', f0 + 0.9 / n); await new Promise(r => setTimeout(r, 30));
      const [sheet, pv] = guideImages(H);
      H.files.push([H.name + '_mold_guide.png', await pngOf(sheet)], [H.name + '_preview.png', await pngOf(pv)]);
      if (H.marks.oracle) { const p2 = H.design.params, size = d => d.kind === 'start' ? p2.startSize : d.kind === 'end' ? p2.endSize : p2.stopSize, EL = { wood: '木 wood', fire: '火 fire', earth: '土 earth', metal: '金 metal', water: '水 water', plain: 'unpainted', free: 'free', rahu: '罗睺', ketu: '计都' };
        const rows = [['disc', 'name', 'kind', 'element', 'colour', 'diameter_fired_mm', 'azimuth_deg', 'latitude_deg']].concat(H.marks.oracle.map(d => [d.key, d.name, d.kind, EL[d.paint] || d.paint, d.color, size(d), Math.round(Math.atan2(d.dir[1], d.dir[0]) * 180 / Math.PI), Math.round(Math.asin(d.dir[2]) * 180 / Math.PI)]));
        H.files.push([H.name + '_painting_key.csv', new TextEncoder().encode('\ufeff' + rows.map(r => r.join(',')).join('\n') + '\n')]); }
      const st = H.stats; allSafe = allSafe && st.safe; if (H.spWarn) sums.push('Spare: ' + H.spWarn);
      const readme = [(n > 1 ? `WALNUT ${'AB'[j]} OF A MATCHED PAIR, HD build` : 'WALNUT, HD build'),
        `${SHAPE_NAME[p.shape]}, ${isBody(p.shape) ? ({ real: 'real heights', imagined: 'imagined surface', bands: 'cloud bands' })[p.texture] || p.texture : p.texture === 'natural' ? 'natural wrinkles' : p.style + ' maze'}, seed ${p.seed}, ${p.parts}-part slip mold, ${p.fired} mm fired, ${p.shrink}% shrinkage`, '',
        `${H.name}_SMOOTH.stl          smooth print master (mm, Z up, resting on Z=0), ${(st.triangles / 1e6).toFixed(2)}M triangles`,
        `${H.name}_mold_pieces.obj/.mtl colour-coded mold pieces, one group per piece, named by pull direction`,
        `piece_*.stl                    one surface patch per mold piece`,
        `${H.name}_parting_lines.obj   parting lines as line segments`,
        H.spare ? `${H.name}_spare.stl            the spare (pour funnel) alone; it is also included in the master and in its mold piece` : 'No spare modelled: add the pour hole in the mold.',
        `${H.name}_natches.csv         natch spots (x, y, z in mm, master coordinates), two per parting face`,
        `natch_knob.stl                 printable natch: set the anchor into the soft plaster of the piece you pour first,`,
        `                               dome standing proud on the parting face; the next piece forms the socket. Use soft soap as usual.`,
        `${H.name}_mold_guide.png      guide sheet for the mold maker` + (p.texture === 'natural' ? '' : ', with the solution route'),
        `${H.name}_preview.png         three views of the finished form`,
        ...(H.marks.oracle ? [`${H.name}_painting_key.csv    every disc: name, glaze colour, size, position`] : []),
        `${H.name}_design.json         the design file`, '',
        `Checks on the smooth master: min. draft ${st.minDraft.toFixed(2)}°, each piece one region: ${st.piecesOk ? 'yes' : 'NO'},`,
        `pull paths blocked: ${st.blocked} of ${st.tested.toLocaleString('en')} (every face tested). Relief depth kept ${Math.round(st.kept * 100)}%.`,
        `Print ${st.print.map(v => v.toFixed(1)).join(' x ')} mm, fired about ${st.fired.map(v => v.toFixed(1)).join(' x ')} mm.`].join('\n');
      const ZHS = { round: '圆形迷宫球', lion: '狮子头', tiger: '虎头', hat: '官帽', heart: '鸡心', lantern: '灯笼', moon: '月球', mercury: '水星', venus: '金星', earth: '地球', mars: '火星', jupiter: '木星', saturn: '土星', uranus: '天王星', neptune: '海王星', pluto: '冥王星', prince: '公子帽', mute: '闷尖', mill: '磨盘', arhat: '罗汉头', buddha: '佛肚', eagle: '鹰嘴', three: '三棱', four: '四棱', twins: '连体', persian: '薄皮核桃', black: '黑核桃', butter: '灰核桃', manchu: '核桃楸', heartnut: '心形核桃', peach: '桃核', europa: '木卫二', io: '木卫一', phobos: '火卫一', unknown: '未名星', };
      const readmeZh = [(n > 1 ? `一对核桃中的 ${'AB'[j]}，高清文件` : '核桃，高清文件'),
        `${ZHS[p.shape]}，${isBody(p.shape) ? ({ real: '真实高程', imagined: '想象表面', bands: '云带' })[p.texture] || '表面' : p.texture === 'natural' ? '天然纹路' : (p.style === 'lattice' ? '规整' : '自然') + '迷宫'}，随机种子 ${p.seed}，6 块注浆石膏模，烧成 ${p.fired} 毫米，收缩率 ${p.shrink}%`, '',
        `${H.name}_SMOOTH.stl          光滑打印母模（毫米，Z 轴向上，底部在 Z=0），${(st.triangles / 1e6).toFixed(2)}M 个三角面`,
        `${H.name}_mold_pieces.obj/.mtl 按颜色区分的各块模，每块一组，以脱模方向命名`,
        `piece_*.stl                    每块模对应的表面`,
        `${H.name}_parting_lines.obj   分模线（线段）`,
        H.spare ? `${H.name}_spare.stl            单独的注浆口（漏斗）；母模和它所在的那块模里也已包含` : '没有做注浆口：请在做模时加上。',
        `${H.name}_natches.csv         定位榫位置（x, y, z，毫米，母模坐标），每个分模面两个`,
        `natch_knob.stl                 可打印的定位榫：先浇的那块模，在石膏未干时把底座埋入，`,
        `                               圆头露出分模面；下一块浇上去就形成凹位。照常涂肥皂水脱模剂。`,
        `${H.name}_mold_guide.png      给做模师傅的说明图（英文）` + (p.texture === 'natural' ? '' : '，含迷宫解法路线'),
        `${H.name}_preview.png         成品三视图`,
        ...(H.marks.oracle ? [`${H.name}_painting_key.csv    每个圆池：名称、釉色、尺寸、位置`] : []),
        `${H.name}_design.json         设计文件`, '',
        `光滑母模检查结果：最小拔模角 ${st.minDraft.toFixed(2)}°，每块模为一个整体：${st.piecesOk ? '是' : '否'}，`,
        `受阻的脱模路径：${st.tested.toLocaleString('en')} 条中 ${st.blocked} 条（每个面都测试过）。纹路/沟槽深度保留 ${Math.round(st.kept * 100)}%。`,
        `打印尺寸 ${st.print.map(v => v.toFixed(1)).join(' x ')} 毫米，烧成后约 ${st.fired.map(v => v.toFixed(1)).join(' x ')} 毫米。`].join('\n');
      H.files.push(['README.txt', new TextEncoder().encode(readme + '\n\n' + '='.repeat(60) + '\n\n' + readmeZh + '\n')]);
      const dir = n > 1 ? H.name.replace(/_[AB]$/, '') + '_pair_HD/' + 'walnut_' + 'AB'[j] + '/' : H.name + '_HD/';
      for (const [nm, d] of H.files) entries[dir + nm] = [d, { level: /\.png$/.test(nm) ? 0 : 1 }];
      zipName = n > 1 ? H.name.replace(/_[AB]$/, '') + '_pair_HD.zip' : H.name + '_HD.zip';
      sums.push(LANG === 'zh' ? `${n > 1 ? 'AB'[j] + '：' : ''}最小拔模角 ${st.minDraft.toFixed(1)}°，${(st.tested / 1e6).toFixed(2)}M 条脱模路径中受阻 ${st.blocked} 条，每块模完整：${st.piecesOk ? '是' : '否'}` : `${n > 1 ? 'AB'[j] + ': ' : ''}min. draft ${st.minDraft.toFixed(1)}°, ${st.blocked} of ${(st.tested / 1e6).toFixed(2)}M pull paths blocked, pieces whole: ${st.piecesOk ? 'yes' : 'no'}`);
      H.files.length = 0;
    }
    const safe = allSafe;
    prog('HD: packing the zip', 0.94); hdOut.textContent = tr('Packing the zip…'); await new Promise(r => setTimeout(r, 30));
    const zipped = fflate.zipSync(entries);
    const secs = Math.round((performance.now() - t0) / 1000);
    const summary = LANG === 'zh' ? sums.join('；') + `。用时 ${Math.floor(secs / 60)} 分 ${secs % 60} 秒。` : sums.join('; ') + `. Built in ${Math.floor(secs / 60)} min ${secs % 60} s.`;
    hdZip = { name: zipName, blob: new Blob([zipped], { type: 'application/zip' }), summary }; hdKey = key;
    hdOut.textContent = (LANG === 'zh' ? (safe ? '高清套件已就绪，可脱模。' : '高清套件已就绪，但未完全通过脱模检查，请看 README。') : (safe ? 'HD kit ready, mold-safe. ' : 'HD kit ready, but NOT fully mold-safe, check the README. ')) + summary;
    hdOut.className = safe ? 'good' : 'bad';
    await saveHD();
  } catch (e) { hdOut.className = ''; hdOut.textContent = tr(e.message === 'cancelled' ? 'HD build cancelled.' : 'HD build failed: ' + e.message); }
  finally { hdToken = null; lockPanel(false); syncOut(); $('saveDesign').disabled = $('saveStl').disabled = !dl || !result || result.stats.fast; $('prog').classList.remove('on'); $('chip').textContent = ''; setHdLabel(); }
};
function setHdLabel() { const fresh = hdZip && hdKey === JSON.stringify(read()); hdBtn.textContent = tr(fresh ? 'Save HD kit again' : 'Build HD (print + mold kit)'); hdBtn.classList.add('primary'); hdBtn.disabled = !dl; }
document.querySelector('.panel').addEventListener('input', () => { if (!hdToken) setHdLabel(); });
document.querySelector('.panel').addEventListener('change', () => { if (!hdToken) setHdLabel(); });

build(true).then(full);

function themeLabel() { const light = document.documentElement.dataset.theme === 'light'; $('theme').textContent = tr(light ? 'Dark' : 'Light'); $('theme').setAttribute('aria-label', tr(light ? 'Switch to dark' : 'Switch to light')); }
$('theme').onclick = () => { const light = document.documentElement.dataset.theme !== 'light'; if (light) document.documentElement.dataset.theme = 'light'; else delete document.documentElement.dataset.theme;
  try { localStorage.setItem('wm-theme', light ? 'light' : 'dark'); } catch (e) {} themeLabel(); };
$('lang').onclick = () => { LANG = LANG === 'zh' ? 'en' : 'zh'; try { localStorage.setItem('wm-lang', LANG); } catch (e) {} applyLang(); syncOut(); handUI(); libRender(); setHdLabel(); themeLabel(); if (lastStats) stats(...lastStats); };
applyLang(); syncOut(); libRender(); themeLabel();
}
