// Everything you see: the pub, the table, balls, cue, smoke. Knows nothing about rules.
{
const T = THREE, F0 = Pool.FLOOR; T.ColorManagement.legacyMode = false;
const { R, L, W, pockets, cushions } = Pool;
const canvas = document.getElementById('c');
const ren = new T.WebGLRenderer({ canvas, antialias: true });
ren.outputEncoding = T.sRGBEncoding; ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFSoftShadowMap;
const scene = new T.Scene(); scene.background = new T.Color('#250b14'); scene.fog = new T.Fog('#250b14', 6, 17);
const cam = new T.PerspectiveCamera(45, 1, 0.03, 30);
const v3 = (x, y, z) => new T.Vector3(x, z, -y); // physics axes to screen axes

const toon = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: 0.72, metalness: 0, envMapIntensity: 0.55, ...o });
const add = (geo, mat, x = 0, h = 0, z = 0, parent = scene, cast = true) => {
  const m = new T.Mesh(geo, mat); m.position.set(x, h, z); m.castShadow = cast; m.receiveShadow = true; parent.add(m); return m; };
const box = (w, h, d, c, x, y, z, p, cast) => add(new T.BoxGeometry(w, h, d), typeof c === 'string' ? toon(c) : c, x, y, z, p, cast);
const cyl = (a, b, h, c, x, y, z, p, n = 20) => add(new T.CylinderGeometry(a, b, h, n), typeof c === 'string' ? toon(c) : c, x, y, z, p);

const hemi = new T.HemisphereLight('#ffe2bd', '#7a3a4c', 0.5); scene.add(hemi);
const lamp = new T.SpotLight('#ffe9c4', 2.3, 9, 1.15, 0.5, 0.6); lamp.position.set(0.15, 2.3, 0.1);
lamp.castShadow = true; lamp.shadow.mapSize.set(2048, 2048); lamp.shadow.camera.near = 0.8; lamp.shadow.camera.far = 4; lamp.shadow.bias = -0.0004; lamp.shadow.radius = 3;
scene.add(lamp, lamp.target);
const warm = new T.PointLight('#ff9a4a', 2.2, 8.5); warm.position.set(0, 1.3, -3.7); scene.add(warm);

// ---- table
const tab0 = scene.children.length;
{
  const H = 0.0365, hole = (x, y, r) => { const p = new T.Path(); p.absarc(x, y, r, 0, Math.PI * 2, true); return p; };
  const flat = (shape, depth, mat, h, bev = 0) => { const g = new T.ExtrudeGeometry(shape, { depth, curveSegments: 24, bevelEnabled: !!bev, bevelThickness: bev, bevelSize: bev, bevelOffset: -bev, bevelSegments: 4 }); g.rotateX(-Math.PI / 2); return add(g, mat, 0, h, 0); };
  const rect = (a, b, r) => { const s = new T.Shape(); s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.absarc(a - r, -b + r, r, -Math.PI / 2, 0); s.lineTo(a, b - r); s.absarc(a - r, b - r, r, 0, Math.PI / 2); s.lineTo(-a + r, b); s.absarc(-a + r, b - r, r, Math.PI / 2, Math.PI); s.lineTo(-a, -b + r); s.absarc(-a + r, -b + r, r, Math.PI, Math.PI * 1.5); return s; };
  const mb = toon('#157f8d', { roughness: 0.96, envMapIntensity: 0.3 }), mc = toon('#0f6675', { roughness: 0.95 }), mw = toon('#8a3b22', { roughness: 0.32, envMapIntensity: 0.9 }); scene.userData.table = { mb, mc, mw };
  const bed = rect(L + 0.12, W + 0.12, 0.05); for (const p of pockets) bed.holes.push(hole(p.x, p.y, p.r));
  flat(bed, 0.02, mb, -0.02);
  for (const c of cushions) { const s = new T.Shape(); c.forEach((p, i) => i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1])); flat(s, H - 0.012, mc, 0.006, 0.006); }
  // wooden frame, its inside edge bitten by the pockets
  const fr = rect(L + 0.17, W + 0.17, 0.09), inner = new T.Path(), a = L + 0.034, b = W + 0.034, N = 1440;
  for (let i = N; i >= 0; i--) { const t = i / N * Math.PI * 2 + 0.001, dx = Math.cos(t), dy = Math.sin(t); let d = Math.min(a / Math.abs(dx), b / Math.abs(dy));
    for (const p of pockets) { const k = p.x * dx + p.y * dy, q = k * k - (p.x * p.x + p.y * p.y) + p.r * p.r; if (q > 0 && k > 0) d = Math.max(d, k + Math.sqrt(q)); }
    i === N ? inner.moveTo(dx * d, dy * d) : inner.lineTo(dx * d, dy * d); }
  fr.holes.push(inner); flat(fr, 0.05, mw, -0.012, 0.008);
  for (const p of pockets) {
    const w = new T.Mesh(new T.CylinderGeometry(p.r, p.r * 0.9, 0.13, 28, 1, true), new T.MeshBasicMaterial({ color: '#160609', side: T.BackSide })); w.position.copy(v3(p.x, p.y, -0.045)); w.scale.set(0.999, 1, 0.999); scene.add(w);
    const f = new T.Mesh(new T.CircleGeometry(p.r, 28), new T.MeshBasicMaterial({ color: '#0d0305' })); f.rotation.x = -Math.PI / 2; f.position.copy(v3(p.x, p.y, -0.1)); scene.add(f);
    const ang = p.x ? Math.atan2(-Math.sign(p.y), -Math.sign(p.x)) : (p.y > 0 ? -Math.PI / 2 : Math.PI / 2), open = p.x ? 1.35 : 1.2; // brass lip, open to the table
    const g = new T.TorusGeometry(p.r + 0.004, 0.007, 8, 30, Math.PI * 2 - open * 2); g.rotateZ(ang + open); g.rotateX(-Math.PI / 2); add(g, toon('#e8b04a', { metalness: 0.75, roughness: 0.3, envMapIntensity: 1 }), p.x, 0.046, -p.y);
  }
  for (const s of [-1, 1]) { for (const i of [-3, -2, -1, 1, 2, 3]) dia(i * L / 4, s * (W + 0.115)); for (const i of [-1, 0, 1]) dia(s * (L + 0.115), i * W / 2); }
  function dia(x, y) { const m = add(new T.CircleGeometry(0.009, 4), new T.MeshBasicMaterial({ color: '#fff3dc' }), x, 0.0468, -y, scene, false); m.rotation.x = -Math.PI / 2; }
  box(2 * L + 0.26, 0.2, 2 * W + 0.26, '#6b2a1c', 0, -0.17, 0); box(2 * L + 0.34, 0.03, 2 * W + 0.34, '#4a1a16', 0, -0.05, 0);
  for (const x of [-1, 1]) for (const z of [-1, 1]) { cyl(0.09, 0.055, 0.55, '#5a2119', x * (L - 0.1), -0.54, z * (W - 0.08)); cyl(0.07, 0.07, 0.03, '#e8b04a', x * (L - 0.1), -0.3, z * (W - 0.08)); }
  const ln = new T.MeshBasicMaterial({ color: '#8fd0c6', transparent: true, opacity: 0.4 }); // head string and spots
  add(new T.PlaneGeometry(0.004, 2 * W), ln, -L / 2, 0.0006, 0, scene, false).rotation.x = -Math.PI / 2;
  add(new T.CircleGeometry(0.008, 16), ln, L / 2, 0.0006, 0, scene, false).rotation.x = -Math.PI / 2;
}

// ---- pub
const pub0 = scene.children.length;
{
  const F = -0.82, cv = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d')); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t; };
  const floor = cv(512, 512, g => { const c = ['#6d3423', '#63301f', '#74392a', '#5b2a1e']; for (let r = 0; r < 8; r++) for (let k = -1; k < 3; k++) { g.fillStyle = c[(r * 3 + k * 5 + 9) % 4]; g.fillRect(k * 256 + (r % 2) * 128, r * 64, 256, 64); g.strokeStyle = '#3c1712'; g.lineWidth = 3; g.strokeRect(k * 256 + (r % 2) * 128, r * 64, 256, 64); } });
  floor.wrapS = floor.wrapT = T.RepeatWrapping; floor.repeat.set(6, 6);
  const fl = add(new T.PlaneGeometry(14.4, 14.4), toon('#ffffff', { map: floor }), 0, F, 0, scene, false); fl.rotation.x = -Math.PI / 2;
  const wall = cv(256, 256, g => { g.fillStyle = '#8c2f3a'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#7d2833'; for (let i = 0; i < 4; i++) g.fillRect(i * 64, 0, 32, 256); });
  wall.wrapS = wall.wrapT = T.RepeatWrapping; wall.repeat.set(7, 1);
  for (let i = 0; i < 4; i++) { const g = new T.Group(); g.rotation.y = i * Math.PI / 2; scene.add(g); const D = i % 2 ? 7 : 4.7;
    add(new T.PlaneGeometry(14, 3.6), toon('#ffffff', { map: wall }), 0, F + 1.8, -D, g, false);
    box(14, 1, 0.06, '#54201c', 0, F + 0.5, -D + 0.04, g, false); box(14, 0.06, 0.12, '#a5532d', 0, F + 1.02, -D + 0.07, g, false);
    for (let k = -9; k < 10; k++) box(0.55, 0.66, 0.03, '#6b2b22', k * 0.72, F + 0.5, -D + 0.08, g, false); }
  // the bar along the back wall
  box(4.6, 1.02, 0.55, '#7a3321', 0, F + 0.51, -3.8); box(4.8, 0.07, 0.72, '#c0713a', 0, F + 1.06, -3.8);
  for (let k = -3; k < 4; k++) box(0.5, 0.7, 0.03, '#94452a', k * 0.63, F + 0.5, -3.51);
  const cols = ['#2f8f6b', '#e2a03a', '#d9483b', '#3f7fae', '#efe0c0', '#8b4a9a', '#c96a2b'];
  box(4.2, 1.5, 0.05, '#3d1417', 0, F + 2.05, -4.64);
  for (let s = 0; s < 3; s++) { const y = F + 1.45 + s * 0.46; box(4.2, 0.04, 0.26, '#a5532d', 0, y, -4.52);
    for (let k = 0; k < 19; k++) { if ((k * 7 + s * 5) % 9 === 0) continue; const x = -1.95 + k * 0.216, h = 0.17 + ((k * 5 + s * 3) % 4) * 0.025, c = cols[(k * 3 + s * 2) % 7]; cyl(0.045, 0.045, h, c, x, y + 0.02 + h / 2, -4.52, scene, 10); cyl(0.015, 0.035, 0.09, c, x, y + 0.06 + h, -4.52, scene, 10); if (k % 2) cyl(0.046, 0.046, 0.06, '#fff3dc', x, y + 0.02 + h / 2, -4.52, scene, 10); } }
  for (const x of [-1.6, -0.55, 0.5, 1.55]) { cyl(0.2, 0.2, 0.08, '#d9483b', x, F + 0.72, -3.1); cyl(0.025, 0.025, 0.66, '#e8b04a', x, F + 0.36, -3.1); cyl(0.15, 0.18, 0.04, '#3d1417', x, F + 0.02, -3.1); }
  cyl(0.03, 0.03, 0.34, '#e8b04a', 0.9, F + 1.26, -3.8); cyl(0.1, 0.1, 0.09, '#e8b04a', 0.9, F + 1.45, -3.8); for (const d of [-0.05, 0.05]) cyl(0.014, 0.02, 0.17, '#fff3dc', 0.9 + d, F + 1.56, -3.74);
  const sign = cv(1024, 200, g => { g.fillStyle = '#250b14'; g.fillRect(0, 0, 1024, 200); g.strokeStyle = '#f2a93b'; g.lineWidth = 10; g.strokeRect(14, 14, 996, 172); g.fillStyle = '#ffd98a'; g.font = '110px "Lilita One",sans-serif'; g.textAlign = 'center'; g.fillText('The Crooked Cue', 512, 138); });
  add(new T.PlaneGeometry(2.3, 0.45), new T.MeshBasicMaterial({ map: sign }), 0, F + 3.14, -4.6, scene, false);
  // dartboard and pictures
  const dart = cv(256, 256, g => { const c = 128; for (const [r, a, b] of [[126, '#250b14', '#250b14'], [104, '#d9483b', '#2f8f6b'], [96, '#250b14', '#efe0c0'], [62, '#d9483b', '#2f8f6b'], [55, '#250b14', '#efe0c0'], [14, '#2f8f6b', '#2f8f6b'], [7, '#d9483b', '#d9483b']]) for (let i = 0; i < 20; i++) { g.fillStyle = i % 2 ? a : b; g.beginPath(); g.moveTo(c, c); g.arc(c, c, r, (i - .5) * Math.PI / 10, (i + .52) * Math.PI / 10); g.fill(); } });
  { const m = add(new T.CylinderGeometry(0.3, 0.3, 0.05, 40), [toon('#250b14'), toon('#ffffff', { map: dart }), toon('#250b14')], 6.9, F + 1.9, 0.9, scene, false); m.rotation.z = Math.PI / 2;
    for (const [z, h, c] of [[-1.1, 0.7, '#3f7fae'], [-0.1, 0.5, '#e2a03a']]) { box(0.05, h + 0.1, 0.62, '#e8b04a', 6.94, F + 1.95, z, scene, false); box(0.06, h, 0.52, c, 6.93, F + 1.95, z, scene, false); }
    for (const [x, h, c] of [[1.3, 0.7, '#3f7fae'], [2.15, 0.5, '#e2a03a'], [-5.6, 0.6, '#2f8f6b']]) { box(0.62, h + 0.1, 0.05, '#e8b04a', x, F + 1.95, 4.64, scene, false); box(0.52, h, 0.06, c, x, F + 1.95, 4.63, scene, false); } } // the left wall belongs to the way out
  for (const x of [-3.6, 3.6]) { cyl(0.38, 0.38, 0.05, '#c0713a', x, F + 0.78, 3.9); cyl(0.04, 0.04, 0.76, '#3d1417', x, F + 0.38, 3.9); cyl(0.24, 0.28, 0.04, '#3d1417', x, F + 0.02, 3.9); for (const d of [-0.62, 0.62]) { cyl(0.19, 0.19, 0.07, '#d9483b', x + d, F + 0.48, 3.9); cyl(0.025, 0.025, 0.46, '#3d1417', x + d, F + 0.23, 3.9); } }
}
// a jukebox, and a rug in front of the saloon doors
{  box(0.62, 1.25, 0.8, '#a3202e', -6.65, F0 + 0.63, -2.2); const a = cyl(0.4, 0.4, 0.62, '#d9483b', -6.65, F0 + 1.25, -2.2); a.rotation.z = Math.PI / 2; for (const [r, c] of [[0.34, '#f2a93b'], [0.27, '#2f8f6b'], [0.2, '#250b14']]) { const m = cyl(r, r, 0.64 + (0.36 - r) * 0.1, c, -6.65, F0 + 1.25, -2.2); m.rotation.z = Math.PI / 2; } for (let i = 0; i < 5; i++) box(0.03, 0.5, 0.05, '#e8b04a', -6.33, F0 + 0.45, -2.44 + i * 0.12);
  const r = cyl(1.0, 1.0, 0.012, '#7d2833', -5.95, F0 + 0.006, 0, scene, 36); r.scale.x = 0.6; const r2 = cyl(0.85, 0.85, 0.016, '#d99a3b', -5.95, F0 + 0.008, 0, scene, 36); r2.scale.x = 0.55; const r3 = cyl(0.75, 0.75, 0.02, '#7d2833', -5.95, F0 + 0.01, 0, scene, 36); r3.scale.x = 0.52; }
// everything plain in the pub becomes one mesh, so phones only draw it once
{ const pos = [], nor = [], col = [], dead = [], v = new T.Vector3(), nm = new T.Matrix3(); scene.updateMatrixWorld(true);
  for (const top of scene.children.slice(pub0)) top.traverse(m => { const a = m.material; if (!m.isMesh || !a.isMeshStandardMaterial || a.map || a.transparent) return; const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry, P = g.attributes.position, N = g.attributes.normal; nm.getNormalMatrix(m.matrixWorld);
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z); col.push(a.color.r, a.color.g, a.color.b); } dead.push(m); });
  dead.forEach(m => m.parent.remove(m)); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); add(g, toon('#ffffff', { vertexColors: true, roughness: 0.55 })); }
// lamp shades, hidden when the camera would look through them
const shades = new T.Group(); scene.add(shades);
box(1.7, 0.03, 0.03, '#e8b04a', 0, 1.32, 0, shades, false);
for (const x of [-0.7, 0, 0.7]) { const s = new T.Mesh(new T.CylinderGeometry(0.05, 0.19, 0.17, 24, 1, true), toon('#d9483b', { side: T.DoubleSide, emissive: '#5a1210' })); s.position.set(x, 1.2, 0); shades.add(s); const b = new T.Mesh(new T.SphereGeometry(0.055, 16, 12), new T.MeshBasicMaterial({ color: '#fff0c4' })); b.position.set(x, 1.13, 0); shades.add(b); }
for (const x of [-0.7, 0.7]) { const c = new T.Mesh(new T.CylinderGeometry(0.006, 0.006, 1.6), toon('#250b14')); c.position.set(x, 2.1, 0); shades.add(c); }

// ---- things on the rail: a beer that fills and empties, an ashtray
const props = new T.Group(); scene.add(props);
const mug = new T.Group(); mug.position.set(-0.55, 0.046, -(W + 0.112)); props.add(mug);
add(new T.CylinderGeometry(0.05, 0.05, 0.004, 24), toon('#fff3dc'), 0, 0.002, 0, mug);
add(new T.CylinderGeometry(0.036, 0.032, 0.11, 20, 1, true), new T.MeshStandardMaterial({ color: '#fff3dc', roughness: 0.1, transparent: true, opacity: 0.3, side: T.DoubleSide, depthWrite: false }), 0, 0.06, 0, mug);
const beer = add(new T.CylinderGeometry(0.033, 0.03, 0.085, 20), toon('#f2a93b', { emissive: '#5a3000' }), 0, 0.048, 0, mug), foam = add(new T.CylinderGeometry(0.0345, 0.033, 0.02, 20), toon('#fffaf0'), 0, 0.1, 0, mug);
{ const h = add(new T.TorusGeometry(0.026, 0.006, 8, 20), toon('#fff3dc'), 0.042, 0.06, 0, mug); h.scale.y = 1.2; }
const tray = new T.Group(); tray.position.set(0.55, 0.046, -(W + 0.112)); props.add(tray);
cyl(0.045, 0.035, 0.018, '#3f7fae', 0, 0.009, 0, tray); cyl(0.034, 0.034, 0.003, '#250b14', 0, 0.018, 0, tray);
const cig = new T.Group(); cig.position.set(0.02, 0.026, 0); cig.rotation.set(0, 0.5, -1.35); tray.add(cig);
cyl(0.005, 0.005, 0.05, '#fff3dc', 0, 0, 0, cig, 10); cyl(0.0052, 0.0052, 0.02, '#d98b45', 0, 0.035, 0, cig, 10); const ember = add(new T.CylinderGeometry(0.0054, 0.0054, 0.007, 10), new T.MeshBasicMaterial({ color: '#ff5a2a' }), 0, -0.027, 0, cig);
let mugLevel = 1, mugGoal = 1; cig.visible = false;

// ---- balls
const COL = ['#fff6e2', '#f6bd2f', '#2f62c4', '#e2392f', '#7a3fa0', '#f07a26', '#20854f', '#9c2430', '#1d1a22'];
const balls = [], sph = new T.SphereGeometry(R, 40, 28), hull = new T.SphereGeometry(R * 1.035, 28, 18), ink = new T.MeshBasicMaterial({ color: '#1f0810', side: T.BackSide });
function skin(i) { const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d'), col = COL[i > 8 ? i - 8 : i];
  g.fillStyle = i > 8 ? '#fff6e2' : col; g.fillRect(0, 0, 512, 256); if (i > 8) { g.fillStyle = col; g.fillRect(0, 66, 512, 124); }
  if (!i) { g.fillStyle = '#e2392f'; for (const [x, y] of [[0, 128], [128, 128], [256, 128], [384, 128], [512, 128]]) { g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); } g.fillRect(0, 0, 512, 9); g.fillRect(0, 247, 512, 9); }
  else for (const x of [128, 384]) { g.fillStyle = '#fff6e2'; g.beginPath(); g.arc(x, 128, 40, 0, 7); g.fill(); g.fillStyle = '#1d1a22'; g.font = '800 48px "Nunito Sans",Arial,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(i, x, 131); if (i === 6 || i === 9) g.fillRect(x - 13, 152, 26, 5); }
  const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 8; return t; }
for (let i = 0; i < 16; i++) { const m = add(sph, toon('#ffffff', { map: skin(i), roughness: 0.14, envMapIntensity: 1 })); m.add(new T.Mesh(hull, ink)); m.quaternion.setFromEuler(new T.Euler(-0.9 + i * 0.37, i * 2.1, i)); m.userData.drop = 0; balls.push(m);
  const hl = new T.Mesh(new T.CircleGeometry(R * 0.2, 16), new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9 })); hl.renderOrder = 3; scene.add(hl); m.userData.hl = hl; }

// ---- cue and aiming lines
const cue = new T.Group(); scene.add(cue);
{ const part = (a, b, len, c, z) => { const m = cyl(a, b, len, c, 0, 0, z + len / 2, cue, 14); m.rotation.x = -Math.PI / 2; return m; };
  part(0.0062, 0.0062, 0.012, '#3f7fae', 0); part(0.0064, 0.0064, 0.024, '#fff3dc', 0.012); part(0.0105, 0.0064, 0.72, '#eec27c', 0.036).rotation.x = Math.PI / 2; part(0.0135, 0.0105, 0.3, '#5a2119', 0.756).rotation.x = Math.PI / 2; part(0.0136, 0.0136, 0.02, '#e8b04a', 1.056); part(0.015, 0.0136, 0.36, '#a3202e', 1.076).rotation.x = Math.PI / 2; part(0.0145, 0.0145, 0.02, '#1f0810', 1.436); }
const lineMat = new T.MeshBasicMaterial({ color: '#fff3dc', transparent: true, opacity: 0.85, depthWrite: false });
const strip = () => { const m = new T.Mesh(new T.PlaneGeometry(1, 0.006), lineMat); m.renderOrder = 1; scene.add(m); return m; };
const lines = [strip(), strip(), strip()], ghost = new T.Mesh(new T.RingGeometry(R - 0.004, R, 40), lineMat); ghost.rotation.x = -Math.PI / 2; scene.add(ghost);
const setLine = (m, x1, y1, x2, y2) => { const l = Math.hypot(x2 - x1, y2 - y1); m.visible = l > 0.004; m.position.set((x1 + x2) / 2, 0.0022, -(y1 + y2) / 2); m.scale.x = l; m.rotation.set(-Math.PI / 2, 0, Math.atan2(y2 - y1, x2 - x1)); };
const dots = new T.InstancedMesh(new T.SphereGeometry(0.0058, 10, 8), new T.MeshBasicMaterial({ color: '#ffe39a' }), 90); dots.frustumCulled = false; dots.count = 0; scene.add(dots);
const handRing = new T.Mesh(new T.RingGeometry(R * 1.5, R * 1.85, 36), new T.MeshBasicMaterial({ color: '#f2a93b' })); handRing.rotation.x = -Math.PI / 2; scene.add(handRing);

// ---- smoke: flat cartoon puffs
const puffTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#fff'; for (const [x, y, r] of [[64, 70, 34], [38, 76, 24], [92, 76, 23], [50, 48, 24], [80, 46, 21]]) { const q = g.createRadialGradient(x, y, r * .55, x, y, r); q.addColorStop(0, '#fff'); q.addColorStop(1, '#fff0'); g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } return new T.CanvasTexture(c); })();
const puffs = []; for (let i = 0; i < 70; i++) { const s = new T.Sprite(new T.SpriteMaterial({ map: puffTex, color: '#e9d8cf', transparent: true, opacity: 0, depthWrite: false, depthTest: false })); s.visible = false; scene.add(s); puffs.push({ s, life: 0 }); }
let puffClock = 0;
const spawn = (burst) => { const p = puffs.find(p => p.life <= 0); if (!p) return; p.max = p.life = burst ? 5 : 7 + Math.random() * 6; p.size = burst ? 0.12 : 0.3 + Math.random() * 0.4; p.burst = burst; p.s.material.rotation = Math.random() * 6; p.dx = (Math.random() - .5) * (burst ? .16 : .07); p.dz = burst ? .08 + Math.random() * .12 : (Math.random() - .5) * .05; p.up = burst ? .06 : .012; p.s.position.set(ox + (burst ? .5 + Math.random() * .1 : (Math.random() - .5) * 2.7), burst ? .13 : .1 + Math.random() * .28, burst ? -(W + .1) : (Math.random() - .5) * 1.4); p.s.visible = true; };

// ---- what drink (or no drink) does to your eyes
let rushV = 0, rushW = 0, rushA = 0; const calmFx = matchMedia('(prefers-reduced-motion: reduce)').matches;
const rt = new T.WebGLRenderTarget(4, 4, { samples: 4 }); rt.texture.encoding = T.sRGBEncoding;
const post = new T.ShaderMaterial({ uniforms: { t: { value: rt.texture }, k: { value: 0 }, c: { value: 0 }, w: { value: 0 }, r: { value: 0 }, s: { value: 0 } }, depthTest: false,
  vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader: `varying vec2 u;uniform sampler2D t;uniform float k,c,w,r,s;void main(){vec2 v=u-.5;float l=dot(v,v);vec2 p=u+k*.003*vec2(sin(u.y*9.+c*1.7),cos(u.x*8.+c*1.3))+v*r*(.05*sin(sqrt(l)*17.-c*6.)-.04);vec2 d=k*.013*vec2(cos(c*.7),.45*sin(c*.9))+r*.012*vec2(cos(c*2.1),sin(c*1.7));vec2 e=v*l*(r*.05+k*.03);
vec4 a=texture2D(t,p+d*.5),b=texture2D(t,p-d*.5);vec3 q=mix(a,b,.42).rgb;q.r=mix(q.r,texture2D(t,p+d*.5+e).r,.6);q.b=mix(q.b,texture2D(t,p-d*.5-e).b,.6);
float g=.012+.02*r;vec3 h=texture2D(t,p+vec2(g,g)).rgb+texture2D(t,p+vec2(-g,g)).rgb+texture2D(t,p+vec2(g,-g)).rgb+texture2D(t,p-vec2(g,g)).rgb;q+=max(h*.25-.12,0.)*(w*.12+r*.26);
float y=dot(q,vec3(.3,.59,.11));q=mix(vec3(y),q,1.+w*.22+r*.25-s*.6);q*=mix(vec3(1.),vec3(1.12,.98,.78),w*.8);q+=vec3(.5,.2,.03)*smoothstep(.12,.5,l)*(w*.2+r*.3);
q*=mix(vec3(1.),vec3(.8,.93,1.08),s);float u2=fract(c*1.15),z=exp(-u2*9.)+.6*exp(-abs(u2-.24)*16.);q*=1.-s*smoothstep(.07,.42,l)*(.62+.25*z);gl_FragColor=vec4(q,1.);\n#include <encodings_fragment>\n}` });
const quad = new T.Mesh(new T.PlaneGeometry(2, 2), post); quad.frustumCulled = false; const qs = new T.Scene(); qs.add(quad); const qc = new T.Camera();

function size() { const w = innerWidth, h = innerHeight, d = Math.min(devicePixelRatio || 1, 2); ren.setPixelRatio(d); ren.setSize(w, h, false); rt.setSize(w * d, h * d); cam.aspect = w / h; cam.fov = w < h ? 58 : 45; cam.updateProjectionMatrix(); }
addEventListener('resize', size); size();

const q = new T.Quaternion(), ax = new T.Vector3(), toCam = new T.Vector3();
const mark = new T.Group(); scene.add(mark); { const a = new T.Mesh(new T.ConeGeometry(0.07, 0.16, 4), new T.MeshBasicMaterial({ color: '#f2a93b', depthTest: false, transparent: true })); a.rotation.x = Math.PI; a.renderOrder = 9; mark.add(a); } mark.visible = false;
{ // what the glossy balls and brass reflect: a simple warm room with a lamp and the bar
  const env = new T.Scene(), q = (w, h, d, c, k, x, y, z) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide })); m.position.set(x, y, z); env.add(m); };
  q(10, 4, 9, '#8c3a40', 0.55, 0, 1, 0); q(9.9, 0.1, 8.9, '#6d3423', 0.6, 0, -0.9, 0); q(9.9, 0.1, 8.9, '#ffd9b0', 0.5, 0, 2.9, 0); q(2.4, 0.05, 0.5, '#fff0cc', 9, 0, 1.6, 0); q(4.4, 1.1, 0.1, '#ffb060', 1.3, 0, 0.9, -4.2); q(1, 1.4, 0.1, '#ffd98a', 1.5, 2.5, 0.8, 4.2);
  scene.environment = new T.PMREMGenerator(ren).fromScene(env, 0.02, 0.05, 20).texture; }
// chalk marks: one on a ball (where to hit it), one on the cloth or rail. A faint copy shows through whatever hides it.
const chalk = [0, 1].map(k => { const g = new T.Group(); for (const [r, c, o, d, n] of [[1.45, '#0b2a3d', 1, true, 4], [1, '#5fd0ff', 1, true, 5], [1, '#5fd0ff', 0.35, false, 6]]) { const m = new T.Mesh(new T.CircleGeometry((k ? 0.011 : 0.0062) * r, 24), new T.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthTest: d, depthWrite: false, side: T.DoubleSide })); m.renderOrder = n; m.position.z = n * 0.0001; g.add(m); } g.visible = false; scene.add(g); return g; });
let shake = 0;
const cam2 = new T.PerspectiveCamera(46, 1, 0.05, 20);
// two tables. The one you play at or watch closely is TG with everything on it, the other one a plain copy. They swap places when you change tables.
const TG = new T.Group(), PG = new T.Group(); scene.add(TG, PG); let ox = 0; const twin = {}, balls2 = [];
{ const kids = scene.children.slice(tab0, pub0), dbl = o => { const c = o.clone(); c.traverse(m => { if (m.isMesh && Object.values(scene.userData.table).includes(m.material)) { const k = Object.keys(scene.userData.table).find(k => scene.userData.table[k] === m.material); m.material = twin[k] ??= m.material.clone(); } }); return c; };
  for (const o of kids) PG.add(dbl(o)); PG.add(shades.clone()); PG.shades = PG.children[PG.children.length - 1]; const l2 = new T.SpotLight('#ffe9c4', 2.3, 9, 1.0, 0.6, 0.6); l2.position.set(0, 2.3, 0); PG.add(l2, l2.target); PG.lamp = l2;
  for (let i = 0; i < 16; i++) { const m = new T.Mesh(sph, balls[i].material); m.add(new T.Mesh(hull, ink)); m.quaternion.copy(balls[i].quaternion); m.userData.drop = 0; PG.add(m); balls2.push(m); }
  TG.add(...kids, lamp, lamp.target, shades, props, ...balls, ...balls.map(b => b.userData.hl), cue, ...lines, ghost, dots, handRing, ...chalk); }
window.View = {
  tg: TG, get ox() { return ox; }, place(h) { ox = Pool.PLACES[h]; TG.position.x = ox; PG.position.x = Pool.PLACES[1 - h]; TG.updateMatrixWorld(true); PG.updateMatrixWorld(true); },
  // the game on the other table: balls as in balls3, tb its cloth
  other(b, tb, dt) { if (PG.tb !== tb) { PG.tb = tb; const t = Pool.table(tb); twin.mb.color.set(t.felt); twin.mc.color.set(t.side); twin.mw.color.set(t.wood); }
    b.forEach((p, i) => { const m = balls2[i], u = m.userData; if (p.on) { u.drop = 0; m.visible = true; m.position.copy(v3(p.x, p.y, R + (p.z || 0))); } else if (p.hole && u.drop < .16) { u.drop += dt * (.25 + u.drop * 5); m.position.y = R - u.drop; m.visible = true; } else m.visible = false; if (p.wx !== undefined && p.on) { ax.set(p.wx, p.wz, -p.wy); const w = ax.length(); if (w > 1e-4) m.quaternion.premultiply(q.setFromAxisAngle(ax.divideScalar(w), Math.min(w * dt, .6))); } }); },
  scene, toon, mark, addPuff(x, h, z, n = 1) { while (n--) { spawn(true); const p = puffs.filter(p => p.burst && p.life === p.max).pop(); if (p) { p.s.position.set(x, h, z); p.size = 0.05; p.max = p.life = 3; } } },
  cue,
  table(t) { const { mb, mc, mw } = scene.userData.table; mb.color.set(t.felt); mc.color.set(t.side); mw.color.set(t.wood); },
  ghostCue(o) { cue.traverse(m => { if (!m.isMesh) return; if (m.material.transparent !== o < 1) { m.material.transparent = o < 1; m.material.needsUpdate = true; } m.material.opacity = o; m.material.depthWrite = o === 1; m.castShadow = o === 1; }); },
  flight(p) { dots.count = p ? Math.min(90, p.length) : 0; if (!p) return; const m = new T.Matrix4(); for (let i = 0; i < dots.count; i++) { const v = v3(p[i][0], p[i][1], p[i][2] + R); m.makeTranslation(v.x, v.y, v.z); dots.setMatrixAt(i, m); } dots.instanceMatrix.needsUpdate = true; },
  marks(b, p) { // b: { x, y, nx, ny } on a ball. p: { x, y, z } on the table
    chalk[0].visible = !!b; if (b) { chalk[0].position.copy(v3(b.x + b.nx * R * 1.045, b.y + b.ny * R * 1.045, R)); chalk[0].lookAt(chalk[0].position.clone().add(v3(ox + b.nx, b.ny, 0))); }
    chalk[1].visible = !!p; if (p) { chalk[1].position.copy(v3(p.x, p.y, p.z + 0.001)); chalk[1].rotation.set(-Math.PI / 2, 0, 0); } },
  breathe(at, dir) { spawn(true); const p = puffs.filter(p => p.burst && p.life === p.max).pop(); if (!p) return; p.s.position.copy(at); p.size = .05; p.max = p.life = 2.6; const v = .32 + Math.random() * .3; p.dx = dir.x * v + (Math.random() - .5) * .14; p.dz = dir.z * v + (Math.random() - .5) * .14; p.up = dir.y * v + .04 + Math.random() * .05; },
  kick(v) { shake = Math.min(0.02, shake + v); },
  cam, v3, canvas, handRing, balls,
  // b: [{x,y,on,wx,wy,wz,hole}]
  balls3(b, dt) { b.forEach((p, i) => { const m = balls[i], u = m.userData;
    if (p.on) { u.drop = 0; m.visible = true; m.position.copy(v3(p.x, p.y, R + (p.z || 0))); }
    else if (p.hole && u.drop < 0.16) { u.drop += dt * (0.25 + u.drop * 5); m.position.x += (p.hole.x - m.position.x) * Math.min(1, dt * 14); m.position.z += (-p.hole.y - m.position.z) * Math.min(1, dt * 14); m.position.y = R - u.drop; m.visible = true; }
    else m.visible = false;
    if (p.wx !== undefined && p.on) { ax.set(p.wx, p.wz, -p.wy); const w = ax.length(); if (w > 1e-4) m.quaternion.premultiply(q.setFromAxisAngle(ax.divideScalar(w), Math.min(w * dt, 0.5 + 0.1 * Math.sin(w)))); }
    u.hl.visible = m.visible && u.drop === 0;
    if (u.hl.visible) { toCam.copy(cam.position).sub(m.position); toCam.x -= ox; toCam.normalize(); ax.set(0.1, 1, 0.12).normalize().add(toCam).normalize(); u.hl.position.copy(m.position).addScaledVector(ax, R * 1.004); ax.add(u.hl.position); ax.x += ox; u.hl.lookAt(ax); } }); },
  aim(o) { cue.visible = !!o; ghost.visible = false; lines.forEach(l => l.visible = false); if (!o) return;
    const { x, y, dx, dy, pull, a, b, len } = o, el = o.el / Math.sqrt(1 + o.el * o.el), ec = Math.sqrt(1 - el * el), back = (R + 0.012 + pull * 0.26) * ec, h = R + b * R * ec + (R + 0.012 + pull * 0.26) * el - R * 0.07;
    cue.scale.set(o.low ? 0.62 : 1, o.low ? 0.62 : 1, 1); cue.position.copy(v3(x - dx * back + dy * a * R, y - dy * back - dx * a * R, h)); cue.lookAt(cue.position.clone().add(v3(ox - dx * ec, -dy * ec, el)));
    if (len <= 0) return; if (o.land) { ghost.visible = true; ghost.position.copy(v3(o.land.x, o.land.y, 0.0024)); ghost.scale.setScalar(1.25); return; } ghost.scale.setScalar(1); const g = o.guide, l1 = Math.min(g.d, len); setLine(lines[0], x + dx * R, y + dy * R, x + dx * l1, y + dy * l1);
    if (g.d <= len) { ghost.visible = true; ghost.position.copy(v3(g.x, g.y, 0.0024)); const r = Math.min(0.32, len - g.d) ; if (g.ox !== undefined) { setLine(lines[1], g.bx + g.ox * R, g.by + g.oy * R, g.bx + g.ox * (R + r * g.cos), g.by + g.oy * (R + r * g.cos)); setLine(lines[2], g.x, g.y, g.x + g.tx * r * 0.7 * g.sin, g.y + g.ty * r * 0.7 * g.sin); } } },
  ren, glow: 1, moodK: 1, lamp(v) { v *= this.moodK; lamp.intensity = PG.lamp.intensity = 2.3 * v; this.glow = v; },
  // the light of the whole pub: hemisphere, lamp, and a colour that washes over it
  mood(h, l, col, k) { hemi.intensity = .5 * h; this.moodK = l; const c = new T.Color(col || '#ffffff'); warm.color.set('#ff9a4a').lerp(c, k); warm.intensity = 2.2 * h * (1 + k); lamp.color.set('#ffe9c4').lerp(c, k * .6); PG.lamp.color.copy(lamp.color); },
  rush(v, wait) { rushV = v; rushW = wait; },
  drink() { mugLevel = 1; mugGoal = 0; setTimeout(() => mugGoal = 1, 2600); },
  puff() { cig.visible = true; for (let i = 0; i < 9; i++) setTimeout(() => spawn(true), i * 130); },
  frame(dt, t, s) { // s: {haze, drunk, smoking}
    mugLevel += (mugGoal - mugLevel) * Math.min(1, dt * 2.5); beer.scale.y = Math.max(0.03, mugLevel); beer.position.y = 0.006 + 0.0425 * beer.scale.y; foam.position.y = 0.014 + 0.085 * mugLevel; foam.visible = mugLevel > 0.1;
    cig.visible = s.smoking; ember.material.color.setHSL(0.03, 1, 0.5 + 0.12 * Math.sin(t * 3)); if (s.smoking && Math.random() < dt * 1.5) spawn(true);
    puffClock += dt * s.haze * 7; while (puffClock > 1) { puffClock--; spawn(false); }
    for (const p of puffs) { if (p.life <= 0) { p.s.visible = false; continue; } p.life -= dt; const f = 1 - p.life / p.max, m = p.s; m.position.x += p.dx * dt; m.position.z += p.dz * dt; m.position.y += p.up * dt; m.scale.setScalar(p.size * (1 + f * (p.burst ? 2.4 : 0.7))); m.material.rotation += dt * 0.06; m.material.opacity = Math.sin(Math.min(1, f) * Math.PI) * (p.burst ? 0.4 : 0.3); }
    shades.visible = PG.shades.visible = cam.position.y < 1.0; if (shake > 1e-4) { cam.position.x += (Math.random() - .5) * shake; cam.position.y += (Math.random() - .5) * shake; cam.rotation.z += (Math.random() - .5) * shake * 0.6; shake *= Math.exp(-dt * 9); } props.visible = true;
    const solo = s.pip && s.pip.solo; if (solo) solo.forEach(o => o.visible = false);
    if (rushW > 0) rushW -= dt; else { rushV *= Math.exp(-dt * .55); if (rushV < .02) rushV = 0; } const rv = rushW > 0 ? 0 : rushV * (calmFx ? .25 : 1); rushA += (rv - rushA) * Math.min(1, dt * 5);
    const U = post.uniforms; if (s.drunk > 0.02 || s.warm > .02 || s.shakes > .02 || rushA > .02) { U.k.value = s.drunk; U.c.value = t; U.w.value = s.warm || 0; U.s.value = s.shakes || 0; U.r.value = rushA * (s.low ? .35 : 1); ren.setRenderTarget(rt); ren.render(scene, cam); ren.setRenderTarget(null); ren.render(qs, qc); } else ren.render(scene, cam);
    if (solo) solo.forEach(o => o.visible = true);
    if (s.pip) { const { x, y, w, h, eye, at } = s.pip; cam2.aspect = w / h; cam2.updateProjectionMatrix(); cam2.position.copy(eye); cam2.lookAt(at); const m = mark.visible, v = [chalk[0].visible, chalk[1].visible]; mark.visible = chalk[0].visible = chalk[1].visible = false; ren.shadowMap.autoUpdate = false; ren.setScissorTest(true); ren.setScissor(x, innerHeight - y - h, w, h); ren.setViewport(x, innerHeight - y - h, w, h); ren.render(scene, cam2); ren.setScissorTest(false); ren.setViewport(0, 0, innerWidth, innerHeight); ren.shadowMap.autoUpdate = true; mark.visible = m; [chalk[0].visible, chalk[1].visible] = v; } }
};
}
