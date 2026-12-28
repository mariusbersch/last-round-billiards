// The cast: bean-bodied animals with noodle arms and legs. Local space: feet at 0, facing +z.
{
const T = THREE, { toon, scene } = View, V = (x, y, z) => new T.Vector3(x, y, z);
const S = new T.SphereGeometry(1, 22, 16), CONE = new T.ConeGeometry(1, 1, 14), CYL = new T.CylinderGeometry(1, 1, 1, 18);
const bean = (g => new T.LatheGeometry(g, 26))([[0, .0], [.1, .005], [.17, .04], [.205, .12], [.21, .2], [.195, .3], [.165, .4], [.12, .47], [.06, .505], [0, .515]].map(p => new T.Vector2(...p)));
const shirt = new T.LatheGeometry([[.2, .13], [.218, .16], [.222, .2], [.208, .3], [.178, .4], [.14, .455], [.12, .47]].map(p => new T.Vector2(...p)), 26);
const DARK = '#1f0810', mats = {}, mat = c => mats[c] ??= toon(c);
const ink = new T.MeshBasicMaterial({ color: DARK, side: T.BackSide });

window.CAST = [
  { id: 'bear', name: 'One-Eyed Buck', c: '#7d4c2d', m: '#cfa67a', shirt: '#7a2f2a', ear: 'round', hat: 'cowboy', hc: '#4a2c1c', big: 1.12, patch: -1, scar: [.62, .1, .5], torn: 1, stubble: 1, gold: 1, slump: .05 },
  { id: 'fox', name: 'Rusty Malone', c: '#d9682a', m: '#efe0c4', shirt: '#4a4038', ear: 'point', tail: 'bush', tc: '#efe0c4', snout: 1.5, hat: 'bandana', hc: '#b3242c', scar: [-.55, .28, -.4], torn: -1, es: [.8, 1.12], stub: 1, gold: 1, slump: -.07 },
  { id: 'frog', name: 'Toothless Tex', c: '#6f9a3a', m: '#c3cf7e', shirt: '#7a5a38', eyes: 'top', hat: 'tiny', hc: '#5a3a22', flat: 1, es: [1.35, .78], lazy: [-.55, .5], warts: 1, drool: 1, tooth: 1, red: 1 },
  { id: 'duck', name: 'Calamity Dot', c: '#e9dcb8', m: '#d98c1c', shirt: '#5a3a5f', beak: 1, tail: 'stub', feet: '#d98c1c', hat: 'cowboy', hc: '#a8794a', black: 1, plaster: [-.35, .62], es: [1.1, .85], chipped: 1, slump: .08, bald: 1 },
  { id: 'raccoon', name: 'Shakes McGraw', c: '#837c84', m: '#ded6cc', shirt: '#3f5a42', ear: 'round', mask: 1, tail: 'ring', tc: '#3a3540', hat: 'cowboy', hc: '#2b2024', snout: 1.2, red: 1, es: [1.25, 1.25], small: .5, shakes: 1, flies: 1, torn: -1, tooth: 1 },
  { id: 'pig', name: 'Bacon Bill', c: '#dd8f92', m: '#c9636b', shirt: '#4b5b6e', ear: 'flop', pig: 1, tail: 'curl', big: 1.1, hat: 'cowboy', hc: '#d8c7a2', ring: 1, stitch: [.7, .12, 1.3], flies: 1, black: -1, es: [.75, 1], stubble: 1, snot: 1 },
  { id: 'goat', name: 'Preacher Cole', c: '#cfc8b8', m: '#a99d88', shirt: '#1f1a1c', ear: 'side', horns: 1, tail: 'stub', snout: 1.4, hat: 'preacher', hc: '#17110f', milky: 1, lazy: [0, -.5], scar: [.45, .32, -.2], es: [1.15, .9], gold: 1, stub: 1 },
  { id: 'rabbit', name: 'Mad Mabel', c: '#b9a592', m: '#efe8da', shirt: '#8a4a2a', ear: 'long', tail: 'puff', tc: '#efe8da', teeth: 1, hat: 'bandana', hc: '#2f5a7a', half: 1, stitch: [-.75, .15, 1.1], es: [1.35, .95], lazy: [.4, 0], red: 1, small: .45, shakes: 1, plaster: [.4, .75] },
];
const KEEP = { id: 'walrus', name: 'Walrus Walt', c: '#7d5b4e', m: '#c4a18a', shirt: '#d9cdb4', walrus: 1, hat: 'cowboy', hc: '#33241c', big: 1.3, star: 1, scar: [-.6, .3, .3], es: [.8, 1.05], stub: 1, black: 1 };

// the law: not in the cast, nobody can play them
window.LAW = [
  { id: 'sheriff', name: 'Sheriff Barker', c: '#8a5a34', m: '#e6d3b0', shirt: '#2c3e63', ear: 'flop', snout: 1.5, tail: 'stub', hat: 'cowboy', hc: '#efe6d0', big: 1.2, star: 1, stubble: 1, es: [.85, .95] },
  { id: 'deputy1', name: 'Deputy Mittens', c: '#6b6f78', m: '#e9e6df', shirt: '#2c3e63', ear: 'point', tail: 'ring', tc: '#33363d', hat: 'cowboy', hc: '#8a6a44', star: 1, es: [1.1, 1.1] },
  { id: 'deputy2', name: 'Deputy Slim', c: '#c9a56a', m: '#f0e2c2', shirt: '#2c3e63', ear: 'round', snout: 1.2, hat: 'cowboy', hc: '#8a6a44', star: 1, slump: .06 },
];

class Noodle { // a soft tube bent along a curve, rebuilt every frame
  constructor(r, m, parent, n = 9, k = 8) { Object.assign(this, { r, n, k }); const g = this.g = new T.BufferGeometry(), ix = [];
    this.p = new Float32Array(n * k * 3); this.q = new Float32Array(n * k * 3); g.setAttribute('position', new T.BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.BufferAttribute(this.q, 3));
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < k; j++) { const a = i * k + j, b = i * k + (j + 1) % k; ix.push(a, b, a + k, b, b + k, a + k); } g.setIndex(ix);
    this.m = new T.Mesh(g, m); this.m.frustumCulled = false; this.m.castShadow = true; parent.add(this.m); }
  set(a, c, b) { const { n, k, r, p, q } = this; let o = 0;
    for (let i = 0; i < n; i++) { const t = i / (n - 1), u = 1 - t, x = u * u * a.x + 2 * u * t * c.x + t * t * b.x, y = u * u * a.y + 2 * u * t * c.y + t * t * b.y, z = u * u * a.z + 2 * u * t * c.z + t * t * b.z;
      let tx = u * (c.x - a.x) + t * (b.x - c.x), ty = u * (c.y - a.y) + t * (b.y - c.y), tz = u * (c.z - a.z) + t * (b.z - c.z); const l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l;
      const f = Math.abs(ty) < .9; let ux = f ? -tz : 0, uy = f ? 0 : tz, uz = f ? tx : -ty; const m = Math.hypot(ux, uy, uz) || 1; ux /= m; uy /= m; uz /= m; const wx = ty * uz - tz * uy, wy = tz * ux - tx * uz, wz = tx * uy - ty * ux;
      for (let j = 0; j < k; j++) { const h = j / k * 6.28318, cs = Math.cos(h), sn = Math.sin(h), nx = ux * cs + wx * sn, ny = uy * cs + wy * sn, nz = uz * cs + wz * sn; q[o] = nx; p[o++] = x + nx * r; q[o] = ny; p[o++] = y + ny * r; q[o] = nz; p[o++] = z + nz * r; } }
    this.g.attributes.position.needsUpdate = this.g.attributes.normal.needsUpdate = true; }
}

const starM = new T.MeshBasicMaterial({ color: '#ffd23e' }), put2 = par => { const g = new T.Group(); for (let i = 0; i < 2; i++) { const m = new T.Mesh(CONE, starM); m.scale.set(.034, .05, .02); m.position.y = i ? -.012 : .012; m.rotation.x = i ? Math.PI : 0; g.add(m); } par.add(g); return g; };
// where the cue is held (B) and which way it points (D) in a fight
const HR = { wind: [[-.36, .98, .02], [-.82, .42, -.42]], swing: [[.12, .9, .34], [.84, -.12, .53]], parry: [[-.3, .66, .38], [.08, .98, .14]] }, HT = { wind: [[-.06, 1.12, 0], [-.08, .62, -.78]], swing: [[.02, .98, .2], [.04, -.42, .9]], parry: [[-.32, 1.14, .36], [.98, .1, .08]] };
const holdOf = d => { if (!d.side || d.flat) return HOLD[d.a] || HOLD.idle; const a = d.a === 'recover' ? 'swing' : d.a, h = (d.side === 't' ? HT : HR)[a]; if (!h) return HOLD[d.a] || HOLD.idle; const m = d.side === 'l' ? -1 : 1; return h.map(v => [v[0] * m, v[1], v[2]]); }; // seen from the fighter: -x is their right hand
const HOLD = { idle: [[-.13, .72, .28], [.22, .92, .3]], recover: [[.12, .78, .4], [.55, -.1, .8]], wind: [[-.3, 1.02, -.04], [-.4, .62, -.68]], swing: [[.06, .9, .42], [.2, .02, .98]], parry: [[-.26, 1.0, .36], [.98, .2, .05]], stun: [[-.25, .55, .2], [-.6, -.62, .3]], hurt: [[-.25, .6, .15], [-.5, .5, -.3]], ko: [[-.3, .7, .1], [-.7, .6, 0]] };
const TAUNT = { dance: 1, laugh: 1, clap: 1, chicken: 1, wiggle: 1, yawn: 1 };
class Animal {
  constructor(id) { const s = this.s = id === 'walrus' ? KEEP : CAST.find(c => c.id === id) || LAW.find(c => c.id === id) || CAST[0]; this.id = s.id;
    const G = this.g = new T.Group(); G.scale.setScalar(s.big || 1); scene.add(G); this.t = Math.random() * 50; this.x = this.z = this.rot = this.sp = this.ph = 0; this.floor = -.82; this.pose = ''; this.poseT = 0; this.blink = 2;
    this.lean = [0, 0]; this.lv = [0, 0]; this.hv = [V(0, 0, 0), V(0, 0, 0)];
    const put = (geo, c, x, y, z, sx, sy, sz, par, line) => { const m = new T.Mesh(geo, typeof c === 'string' ? mat(c) : c); m.position.set(x, y, z); m.scale.set(sx, sy ?? sx, sz ?? sx); m.castShadow = true; par.add(m); if (line) { const o = new T.Mesh(geo, ink); o.scale.setScalar(line); if (geo === bean) o.position.y = -.51 * (line - 1) / 2; m.add(o); } return m; };
    const B = this.b = new T.Group(); G.add(B); put(bean, s.c, 0, 0, 0, 1, 1, .92, B, 1.05); const sh = put(shirt, s.shirt, 0, 0, 0, 1, 1, .92, B); sh.material = toon(s.shirt, { side: T.DoubleSide });
    const H = this.h = new T.Group(); H.position.y = .46; B.add(H); const W = s.flat ? .27 : .235, hy = .2;
    put(S, s.c, 0, hy, 0, W, s.flat ? .19 : .225, .215, H, 1.045);
    // face
    const decal = (az, el, roll, par = H) => { const d = V(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)), q = new T.Group(); q.position.set(d.x * W * 1.0, hy + d.y * (s.flat ? .19 : .225), d.z * .215); q.quaternion.setFromUnitVectors(V(0, 0, 1), d); q.rotateZ(roll); par.add(q); return q; };
    const cut = (az, el, roll, len, c, n) => { const q = decal(az, el, roll); put(S, c, 0, 0, .002, .006, len, .005, q); for (let i = 0; i < n; i++) put(S, c === '#8f2f3a' ? '#e6a9a0' : DARK, 0, (i / (n - 1) - .5) * len * 1.5, .005, .02, .0035, .004, q); };
    if (s.scar) cut(s.scar[0], s.scar[1], s.scar[2], .075, '#8f2f3a', 3); if (s.stitch) cut(s.stitch[0], s.stitch[1], s.stitch[2], .07, '#5f2329', 6);
    if (s.plaster) for (const k of [-1, 1]) put(S, '#e8c39a', 0, 0, .004, .011, .042, .006, decal(s.plaster[0], s.plaster[1], k * .75));
    if (s.warts) for (const [x, y] of [[-.9, .1], [-.7, -.15], [.8, .05], [1.0, .3], [.55, .55], [-1.1, .4]]) put(S, '#8fae4c', 0, 0, 0, .014 + Math.abs(x) * .006, .014, .012, decal(x, y, 0));
    if (s.stubble) for (let i = 0; i < 26; i++) { const x = -1.1 + (i % 13) * .18, y = -.42 - (i / 13 | 0) * .2; put(S, '#3a2018', 0, 0, .002, .004, .009, .004, decal(x, y, i)); }
    if (s.bald) for (const [x, y] of [[-1.5, .3], [-1.75, .1], [2.2, .2]]) put(S, '#e3a48c', 0, 0, -.004, .04, .032, .01, decal(x, y, x));
    const top = s.eyes === 'top', ey = top ? .37 : .265, ez = top ? .1 : .165, ex = top ? .12 : .083, er = top ? .085 : .074, er0 = er; this.eyes = [];
    if (s.mask) for (const k of [-1, 1]) put(S, '#3a3540', k * .1, .25, .13, .1, .075, .085, H).rotation.z = -k * .35;
    if (s.black) put(S, '#5b2f5e', s.black * ex, ey - .012, ez - .012, er * 1.5, er * 1.38, er * .8, H);
    for (const k of [-1, 1]) { const i = k < 0 ? 0 : 1, er = er0 * (s.es ? s.es[i] : 1), e = new T.Group(); e.position.set(k * ex, ey, ez); H.add(e); put(S, s.red ? '#f3c9b8' : '#f4ecd6', 0, 0, 0, er, er, er, e, 1.07); if (s.red) for (let v = 0; v < 7; v++) { const h = v * .9 + k, q = put(S, '#c8382f', Math.cos(h) * er * .72, Math.sin(h) * er * .72, er * .69, er * .2, er * .022, er * .03, e); q.rotation.z = h; }
      const ps = (s.small || 1) * .46, p = put(S, s.milky && k > 0 ? '#b9c6c8' : DARK, 0, 0, er * .82, er * ps, er * ps, er * .3, e); if (s.patch === k) { e.visible = false; put(S, '#17100f', k * ex, ey, ez + er * .55, er * 1.02, er * .95, er * .42, H); const b = put(new T.TorusGeometry(.236, .009, 6, 40), '#17100f', 0, ey - .005, 0, 1, 1, 1, H); b.rotation.set(1.57, k * .22, 0); } const lid = new T.Mesh(new T.SphereGeometry(er * 1.09, 18, 10, 0, 6.2832, 0, 1.5708), mat(s.mask ? '#3a3540' : s.c)); e.add(lid); this.eyes.push({ p, lid, r: er, vx: 0, vy: 0, x: 0, y: 0, lazy: s.lazy ? s.lazy[i] : 0 }); }
    const sn = s.snout || 1;
    if (s.beak) { put(S, s.m, 0, .165, .24, .12, .035, .13, H, 1.08); this.jaw = put(S, '#d9831a', 0, .135, .22, .1, .025, .11, H); }
    else if (s.pig) { const c = put(CYL, s.m, 0, .16, .22, .075, .07, .062, H, 1.07); c.rotation.x = 1.57; for (const k of [-1, 1]) put(S, '#8c3540', k * .027, .16, .257, .013, .02, .008, H); this.jaw = put(S, '#8c2f3a', 0, .075, .19, .045, .014, .02, H); }
    else if (s.eyes === 'top') { put(S, s.m, 0, .12, .05, .25, .1, .185, H); this.jaw = put(S, '#8c2f3a', 0, .165, .19, .13, .012, .04, H); }
    else { put(S, s.m, 0, .13, .17, .1, .075, .08 * sn, H); put(S, DARK, 0, .17, .17 + .078 * sn, .034, .025, .022, H); this.jaw = put(S, '#8c2f3a', 0, .085, .18 + .05 * sn, .035, .013, .02, H); }
    if (s.teeth) { put(S, '#e9d98f', -.018, .066, .245, .015, .036, .008, H).rotation.z = .18; put(S, '#d9c06a', .017, .078, .24, .012, .018, .008, H).rotation.z = -.3; }
    const mz = s.flat ? .232 : s.beak ? .3 : .19 + .05 * sn; if (s.gold) put(S, new T.MeshStandardMaterial({ color: '#f0b428', metalness: 1, roughness: .2 }), .018, .079, mz, .011, .015, .008, H); if (s.tooth) put(S, '#e2cf7a', s.flat ? -.05 : -.014, s.flat ? .148 : .07, mz, .012, .02, .008, H).rotation.z = .25;
    if (s.chipped) { put(S, DARK, .07, .168, .345, .028, .02, .035, H); put(S, '#8a5410', -.03, .2, .325, .05, .004, .004, H).rotation.z = .5; }
    if (s.ring) put(new T.TorusGeometry(.026, .005, 8, 20), new T.MeshStandardMaterial({ color: '#e8b04a', metalness: .9, roughness: .25 }), 0, .115, .262, 1, 1, 1, H);
    if (s.drool) this.drool = put(S, new T.MeshStandardMaterial({ color: '#d8f0e4', transparent: true, opacity: .75, roughness: .05 }), .075, .13, .215, .009, .04, .009, H);
    if (s.snot) this.snot = put(S, new T.MeshStandardMaterial({ color: '#b9d86a', transparent: true, opacity: .7, roughness: .05 }), .035, .145, .275, .02, .02, .02, H);
    if (s.flies) this.flies = [0, 1, 2].map(() => put(S, DARK, 0, .5, 0, .009, .007, .009, G));
    if (s.star) { const m = new T.MeshStandardMaterial({ color: '#f0b428', metalness: .9, roughness: .25 }); for (let i = 0; i < 5; i++) { const q = put(CONE, m, .085 + Math.sin(i * 1.2566) * .022, .385 + Math.cos(i * 1.2566) * .022, .172, .014, .035, .006, B); q.rotation.z = -i * 1.2566; } }
    { const k = s.id.length % 2 ? 1 : -1, q = put(new T.BoxGeometry(.075, .065, .01), '#a08a5c', k * .1, .24, .178, 1, 1, 1, B); q.rotation.set(-.12, k * .48, .2); }
    if (s.walrus) for (const k of [-1, 1]) { put(S, s.m, k * .06, .13, .2, .085, .065, .07, H); const c = put(k > 0 ? CYL : CONE, '#e9dcae', k * .06, k > 0 ? .065 : .02, .23, .02, k > 0 ? .06 : .17, .02, H); c.rotation.x = Math.PI; }
    const E = s.ear;
    for (const k of [-1, 1]) {
      if (E === 'round') { const tn = s.torn === k; put(S, s.c, k * .17, tn ? .345 : .37, -.02, .075, tn ? .045 : .075, .045, H, 1.08); if (tn) for (const j of [-1, 0, 1]) put(CONE, s.c, k * .17 + j * .034, .385 + (j ? 0 : .012), -.02, .016, .035, .02, H).rotation.z = -j * .5; put(S, s.m, k * .17, .37, .012, .045, .045, .025, H); }
      if (E === 'point') { const e = put(CONE, s.c, k * .14, .43, -.01, .075, .19, .045, H, 1.07); e.rotation.z = -k * .25; if (s.torn === k) { put(S, '#5a1f1c', k * .19, .44, .0, .03, .026, .06, H); put(S, DARK, k * .2, .4, .02, .018, .015, .05, H); } else put(CONE, DARK, k * .157, .49, -.01, .035, .085, .024, H).rotation.z = -k * .25; }
      if (E === 'long') { const e = new T.Group(); e.position.set(k * .09, .38, -.03); e.rotation.z = -k * .16; H.add(e); const hf = s.half && k > 0; put(S, s.c, 0, hf ? .08 : .17, 0, .055, hf ? .11 : .2, .035, e, 1.06); put(S, '#c98079', 0, hf ? .08 : .17, .022, .03, hf ? .07 : .15, .02, e); if (hf) put(new T.TorusGeometry(.05, .013, 8, 18), '#efe6d0', 0, .13, 0, 1, .8, 1, e).rotation.x = 1.57; else put(S, DARK, .035, .27, .01, .018, .02, .04, e); (this.ears ??= []).push(e); }
      if (E === 'flop') { const e = put(CONE, s.c, k * .15, .385, .06, .07, .14, .035, H, 1.07); e.rotation.set(.9, 0, -k * .5); }
      if (E === 'side') { const e = put(S, s.c, k * .27, .25, -.02, .1, .04, .05, H, 1.07); e.rotation.z = -k * .35; }
      if (s.horns) { const h = put(new T.TorusGeometry(.1, .026, 8, 14, k > 0 ? .95 : 2.3), '#8a7a62', k * .09, .39, -.1, 1, 1, 1, H); h.rotation.y = 1.57 + k * .25; h.rotation.x = 0; }
    }
    if (s.horns) { const c = put(CONE, '#fffaf0', 0, -.01, .2, .045, .14, .035, H); c.rotation.x = Math.PI - .2; }
    const hc = s.hc, hat = s.hat, hy0 = s.flat ? .36 : .4;
    if (hat === 'cowboy' || hat === 'tiny' || hat === 'preacher') { const q = new T.Group(), z = hat === 'tiny' ? .62 : 1; q.position.set(hat === 'tiny' ? .015 : 0, s.flat ? .375 : .385, -.015); q.rotation.set(-.1, 0, hat === 'preacher' ? .04 : (s.id.length % 2 ? -.17 : .15)); q.scale.setScalar(z); H.add(q); const fl = hat === 'preacher';
      const br = new T.CylinderGeometry(.33, .33, .014, 34, 3), P = br.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), zz = P.getZ(i); P.setY(i, P.getY(i) + (fl ? .01 : x * x * .95 - zz * zz * .28) + Math.sin(x * 23 + zz * 17) * .006); } br.computeVertexNormals(); put(br, hc, 0, 0, 0, fl ? .82 : .92, 1, .86, q); put(new T.CylinderGeometry(fl ? .15 : .125, .172, .16, 26), hc, 0, .08, 0, 1, 1, .92, q); if (!fl) for (const k of [-1, 1]) put(S, hc, k * .058, .155, 0, .07, .035, .115, q); put(new T.CylinderGeometry(.168, .176, .032, 26), fl ? '#6d6257' : '#17110f', 0, .022, 0, 1, 1, .93, q); put(S, DARK, .055, .1, .137, .013, .013, .012, q); put(S, '#e6d2a8', .055, .1, .134, .02, .02, .01, q); }
    if (hat === 'bandana') { put(new T.TorusGeometry(.135, .042, 10, 22), hc, 0, .45, 0, 1, 1, 1, B).rotation.x = 1.57; const c = put(CONE, hc, 0, .355, .165, .11, .17, .03, B); c.rotation.x = Math.PI - .12; for (const [x, y] of [[-.04, .4], [.04, .4], [0, .35], [0, .42]]) put(S, '#efe6d0', x, y, .196, .008, .008, .004, B); }
    if (hat === 'beanie') { put(new T.SphereGeometry(1, 20, 10, 0, 6.2832, 0, 1.45), hc, 0, .3, -.01, .2, .17, .19, H); put(S, '#fff3dc', 0, .475, -.01, .045, .045, .045, H); put(new T.TorusGeometry(.193, .027, 8, 24), '#fff3dc', 0, .325, -.01, 1, .95, 1, H).rotation.x = 1.57; }
    if (hat === 'cap') { put(S, hc, 0, .4, .01, .2, .065, .2, H, 1.04); put(S, hc, 0, .385, .15, .13, .02, .1, H); }
    if (hat === 'trucker') { put(new T.SphereGeometry(1, 20, 10, 0, 6.2832, 0, 1.5), hc, 0, .32, -.02, .185, .15, .185, H); put(S, '#fff3dc', 0, .4, .1, .07, .05, .05, H); put(S, hc, 0, .335, .2, .12, .014, .12, H); }
    if (hat === 'bowler') { put(new T.SphereGeometry(1, 20, 10, 0, 6.2832, 0, 1.57), hc, 0, .37, -.06, .125, .13, .125, H); put(CYL, hc, 0, .375, -.06, .18, .016, .18, H); put(CYL, '#f2a93b', 0, .395, -.06, .128, .028, .128, H); }
    if (hat === 'bucket') { put(new T.CylinderGeometry(.13, .175, .13, 20), hc, 0, .43, -.02, 1, 1, 1, H); put(new T.CylinderGeometry(.175, .25, .05, 20), hc, 0, .35, -.02, 1, 1, 1, H); }
    if (hat === 'scarf') { put(new T.TorusGeometry(.13, .045, 10, 22), hc, 0, .455, 0, 1, 1, 1, B).rotation.x = 1.57; put(S, hc, .08, .34, .17, .045, .13, .025, B).rotation.z = .15; }
    if (hat === 'tie') { put(CONE, hc, 0, .33, .175, .042, .2, .015, B); put(S, hc, 0, .435, .145, .032, .026, .022, B); }
    if (hat === 'bow' || hat === 'bowtie') { const p = hat === 'bow' ? H : B, y = hat === 'bow' ? .36 : .43, x = hat === 'bow' ? .15 : 0, z = hat === 'bow' ? .1 : .17; for (const k of [-1, 1]) put(CONE, hc, x + k * .04, y, z, .038, .07, .022, p).rotation.z = k * 1.57; put(S, hc, x, y, z, .02, .02, .02, p); }
    // tail
    const tl = this.tail = new T.Group(); tl.position.set(0, .1, -.17); B.add(tl);
    if (s.tail === 'bush') { put(S, s.c, 0, .1, -.12, .085, .2, .085, tl, 1.05).rotation.x = -.7; put(S, s.tc, 0, .22, -.235, .062, .1, .062, tl).rotation.x = -.7; }
    if (s.tail === 'ring') for (let i = 0; i < 6; i++) put(S, i % 2 ? s.tc : s.c, 0, .02 + i * .05, -.05 - i * .035, .065, .045, .065, tl).rotation.x = -.6;
    if (s.tail === 'stub') { const c = put(CONE, s.c, 0, .05, -.06, .05, .15, .04, tl); c.rotation.x = -.9; } if (s.tail === 'puff') put(S, s.tc, 0, .02, -.04, .07, .07, .07, tl);
    if (s.tail === 'curl') put(new T.TorusGeometry(.035, .011, 7, 18, 5.4), s.c, 0, .05, -.05, 1, 1, 1, tl).rotation.y = 1.2;
    // limbs
    const lm = mat(s.feet || s.c), am = mat(s.shirt); this.arm = [0, 1].map(() => new Noodle(.036, am, G)); this.leg = [0, 1].map(() => new Noodle(.042, lm, G));
    this.hand = [0, 1].map(k => { const m = new T.Object3D(); m.position.set(k ? -.3 : .3, .5, .05); return m; }); this.hn = [new Hand(s.c, 1, G), new Hand(s.c, -1, G)]; this.foot = [0, 1].map(() => put(S, s.feet || DARK, 0, 0, 0, .075, .045, .11, G));
    const mug = this.mug = new T.Group(); G.add(mug); { const q = put(new T.TorusGeometry(.028, .008, 8, 18), '#fff3dc', .05, .03, 0, 1, 1.2, 1, mug); } put(CYL, '#f2a93b', 0, .03, 0, .042, .1, .042, mug); put(S, '#fffaf0', 0, .085, 0, .048, .026, .048, mug); mug.visible = false;
    const stick = this.stick = put(new T.CylinderGeometry(.008, .016, 1.35, 10), '#e0b060', 0, 0, 0, 1, 1, 1, G); stick.visible = false;
    const cig = this.cig = new T.Group(); cig.position.set(.05, s.beak ? .15 : .1, s.flat ? .23 : .27); cig.rotation.set(1.45, 0, -.35); H.add(cig); put(CYL, '#fff3dc', 0, .035, 0, .009, .075, .009, cig); put(CYL, new T.MeshBasicMaterial({ color: '#ff5a2a' }), 0, .077, 0, .0095, .012, .0095, cig); cig.visible = false; if (s.stub) { const q = put(CYL, '#8a6a42', .055, s.beak ? .15 : .095, mz + .03, .011, .06, .011, H); q.rotation.set(1.45, 0, -.45); put(S, '#ff6a2a', .083, s.beak ? .15 : .1, mz + .06, .01, .01, .01, H); }
    this.top = (.4 + .46 + .5) * (s.big || 1);
  }
  at(x, z, rot) { this.x = x; this.z = z; if (rot !== undefined) this.rot = rot; return this; }
  act(p, t = 1.6) { this.pose = p; this.poseT = t; }
  dispose() { scene.remove(this.g); this.arm.concat(this.leg).forEach(n => n.g.dispose()); }
  // o: { seat: height, reach: [world, world], bac, look: world, smoke, stick, wipe }
  update(dt, o = {}) {
    const t = this.t += dt, G = this.g, k = G.scale.x, bac = o.bac || 0, dz = Math.max(0, bac - .7), pose = this.poseT > 0 ? this.pose : ''; this.poseT -= dt; const tn = TAUNT[pose] ? pose : ''; if (tn) o = { ...o, reach: null, stick: false, wipe: false };
    G.position.set(this.x, this.floor, this.z); const turn = this.rot + (tn === 'wiggle' ? Math.PI : tn === 'dance' ? Math.sin(t * 3.2) * .7 : 0); let dr = ((turn - G.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI; if (dr < -Math.PI) dr += Math.PI * 2; G.rotation.y += dr * Math.min(1, dt * 11);
    const sp = this.sp, mv = Math.min(1, sp / 1.2); this.ph += dt * (3 + sp * 4.2) * (mv > .05 ? 1 : 0); const ph = this.ph;
    // underdamped body and head: this is where the floppiness comes from
    const shk = this.s.shakes ? (Math.sin(t * 31) * .35 + (Math.sin(t * 1.7) > .93 ? Math.sin(t * 60) * 2.2 : 0)) * .02 : 0, goal = o.duel ? [{ swing: .5, recover: .3, wind: -.2, hurt: -.45, stun: .25 }[o.duel.a] || .06, { wind: .12, hurt: .2, stun: Math.sin(t * 6) * .25 }[o.duel.a] || 0] : tn ? [tn === 'laugh' ? -.22 + Math.sin(t * 16) * .09 : tn === 'wiggle' ? .5 : tn === 'chicken' ? .28 + Math.sin(t * 8) * .12 : tn === 'yawn' ? -.2 : .04, tn === 'dance' ? Math.sin(t * 6.4) * .34 : tn === 'wiggle' ? Math.sin(t * 13) * .3 : 0] : [mv * .2 + (o.reach ? .5 : 0) + dz * .06 * Math.sin(t * 1.3), dr * .5 + dz * .08 * Math.sin(t * .9 + 1) + mv * .07 * Math.sin(ph) + (this.s.slump || 0) + shk];
    for (const i of [0, 1]) { this.lv[i] += ((goal[i] - this.lean[i]) * 70 - this.lv[i] * 9.5) * dt; this.lean[i] += this.lv[i] * dt; }
    const hop = pose === 'cheer' ? Math.abs(Math.sin(t * 9)) * .16 : tn === 'dance' ? Math.abs(Math.sin(t * 6.4)) * .07 : tn === 'chicken' ? Math.max(0, Math.sin(t * 8)) * .06 : 0, hip = (o.seat ? o.seat / k + .0 : .3 + Math.abs(Math.cos(ph)) * .035 * mv + Math.sin(t * 2.2) * .006) + hop, B = this.b;
    B.position.set(0, hip, 0); B.rotation.set(this.lean[0], 0, this.lean[1]); const sq = 1 + Math.sin(t * 2.2) * .012 - Math.abs(this.lv[0]) * .008; B.scale.set(1 / sq, sq, 1 / sq);
    const H = this.h; let hx = -this.lean[0] * .75 - this.lv[0] * .035, hy = 0; if (pose === 'drink') hx -= .55 * Math.sin(Math.min(1, (1.6 - Math.min(1.6, this.poseT)) * 2.4) * 1.57); if (pose === 'sad') hx += .5; if (tn === 'laugh') hx -= .3 + Math.sin(t * 16) * .1; if (tn === 'yawn') hx -= .45; if (tn === 'chicken') hx += Math.sin(t * 8) * .3; if (tn === 'wiggle') hx += .3; if (pose === 'talk') hx += Math.sin(t * 17) * .06;
    let lx = 0, ly = 0; if (o.look) { const dx = o.look.x - this.x, dzz = o.look.z - this.z, a = Math.atan2(dx, dzz) - G.rotation.y, w = Math.atan2(Math.sin(a), Math.cos(a)); hy = Math.max(-1.1, Math.min(1.1, w)); lx = Math.max(-1, Math.min(1, w - hy + hy * .4)); ly = Math.max(-1, Math.min(.6, (o.look.y - (this.floor + 1.1 * k)) / Math.hypot(dx, dzz) * 1.4)); }
    H.rotation.x += (hx - H.rotation.x) * Math.min(1, dt * 14); H.rotation.y += (hy - H.rotation.y) * Math.min(1, dt * 6); H.rotation.z = -this.lean[1] * .5 - this.lv[1] * .05 + (pose === 'sad' ? .2 : 0) + shk * 1.5 - (this.s.slump || 0) * .6;
    this.blink -= dt; if (this.blink < -.13) this.blink = 1.5 + Math.random() * 4;
    for (const e of this.eyes) { e.vx += ((lx * .55 * (e.lazy ? .3 : 1) + e.lazy + (e.lazy ? Math.sin(t * .8) * .15 : 0) - e.x) * 90 - e.vx * 7 - this.lv[1] * 5) * dt; e.vy += ((ly * .5 - e.y) * 90 - e.vy * 7 - this.lv[0] * 5) * dt; e.x = Math.max(-.8, Math.min(.8, e.x + e.vx * dt)); e.y = Math.max(-.8, Math.min(.8, e.y + e.vy * dt)); const z = Math.sqrt(Math.max(.1, 1 - e.x * e.x - e.y * e.y)); e.p.position.set(e.x * e.r * .86, e.y * e.r * .86, z * e.r * .86); e.p.lookAt(e.p.getWorldPosition(new T.Vector3()).multiplyScalar(2).sub(e.p.parent.getWorldPosition(new T.Vector3())));
      e.lid.rotation.x = this.blink < 0 || tn === 'laugh' ? 1.4 : tn === 'yawn' ? 1.1 : -.75 + Math.min(1.25, dz * .62) + (pose === 'sad' ? .5 : 0); }
    this.jaw.scale.y = tn === 'yawn' ? .07 : tn === 'laugh' ? .035 + .03 * Math.abs(Math.sin(t * 16)) : pose === 'talk' ? .012 + .03 * Math.abs(Math.sin(t * 19)) : pose === 'cheer' ? .045 : this.s.beak ? .025 : .013;
    if (this.ears) this.ears.forEach((e, i) => { e.rotation.x = -.15 - this.lv[0] * .12 + Math.sin(t * 2 + i) * .04; }); this.tail.rotation.y = Math.sin(t * (tn === 'wiggle' ? 22 : pose === 'cheer' ? 14 : 2.6)) * (tn === 'wiggle' ? .8 : .35); this.tail.rotation.x = -this.lv[0] * .1;
    if (this.drool) { const f = (t * .35) % 1; this.drool.scale.y = .015 + .05 * f; this.drool.position.y = .15 - .05 * f; } if (this.snot) { const f = (t * .3) % 1; this.snot.scale.setScalar(f < .9 ? .006 + .04 * f : .002); }
    if (this.flies) this.flies.forEach((f, i) => f.position.set(Math.sin(t * (3.1 + i) + i * 2) * .34, 1.2 + Math.sin(t * (4.3 + i * .7)) * .13, Math.cos(t * (2.7 + i * .8) + i) * .32));
    const D = o.duel, down = D && D.a === 'ko'; G.rotation.order = 'YXZ'; this.fall = (this.fall || 0) + ((down ? 1 : 0) - (this.fall || 0)) * Math.min(1, dt * 7); G.rotation.x = -1.45 * this.fall; G.position.y = this.floor + .16 * this.fall * k;
    this.dizzy = Math.max(0, (this.dizzy || 0) - dt); if (this.dizzy > 0 && !this.stars) this.stars = [0, 1, 2, 3].map(() => put2(G)); if (this.stars) this.stars.forEach((q, i) => { q.visible = this.dizzy > 0; q.position.set(Math.sin(t * 5 + i * 1.57) * .3, 1.42 + Math.sin(t * 7 + i) * .04, Math.cos(t * 5 + i * 1.57) * .3); q.rotation.y = t * 4; });
    // legs and feet
    B.updateMatrix();
    for (const i of [0, 1]) { const sd = i ? -1 : 1, a = ph + i * Math.PI, hipP = V(sd * .1, .05, 0).applyMatrix4(B.matrix), f = this.foot[i];
      if (o.seat) f.position.set(sd * .12, hip - .24 + Math.sin(t * 2 + i * 2) * .015, .24 + Math.sin(t * 2.4 + i * 3) * .04); else f.position.set(sd * (.11 + dz * .02), .045 + Math.max(0, Math.cos(a)) * .13 * mv + hop * .8, .03 + Math.sin(a) * .21 * mv);
      f.rotation.x = o.seat ? .3 : -Math.sin(a) * .5 * mv; const c = hipP.clone().add(f.position).multiplyScalar(.5); c.z += o.seat ? .16 : .06 + .05 * mv; c.y += o.seat ? .1 : 0; c.x += sd * .02; this.leg[i].set(hipP, c, V(f.position.x, f.position.y + .01, f.position.z - .03)); }
    // arms and hands chase their target on a spring
    G.updateMatrix(); G.updateWorldMatrix(false, false);
    for (const i of [0, 1]) { const sd = i ? -1 : 1, sh = V(sd * .165, .37, .02).applyMatrix4(B.matrix), h = this.hand[i], g = V(sd * .27, sh.y - .34, .06); let stiff = 130, damp = 9;
      if (mv > .05) { g.z = -Math.sin(ph + i * Math.PI) * .24; g.y += .05; g.x = sd * (.27 + .04 * mv); }
      if (o.seat) g.set(sd * .17, sh.y - .12, .3);
      if (o.stick && i === 1 && mv < .3) g.set(-.3, .62, .16);
      if (o.wipe && i === 0) g.set(.1 + Math.sin(t * 5) * .16, sh.y - .06, .42 + Math.cos(t * 5) * .04);
      if (o.mug && i === 0) g.set(.2, sh.y - .08, .3);
      if (pose === 'drink' && i === 0) { g.set(.05, sh.y + .2, .33).applyAxisAngle(V(0, 1, 0), H.rotation.y); } if (pose === 'cheer') g.set(sd * .32, sh.y + .5, .05 + Math.sin(t * 14 + i) * .08); if (pose === 'wave' && i === 0) g.set(.36 + Math.sin(t * 9) * .09, sh.y + .42, .1); if (pose === 'sad') g.set(sd * .16, sh.y - .38, .16);
      if (pose === 'throw' && i) { const u = 1 - this.poseT / .7; g.set(-.26, sh.y + (u < .5 ? .36 : .12), u < .5 ? -.2 : .52); stiff = 320; damp = 18; } if (pose === 'talk') g.set(sd * .28, sh.y - .06 + Math.sin(t * 7 + i * 2) * .08, .24);
      if (tn === 'dance') g.set(sd * (.3 + .06 * Math.sin(t * 6.4)), sh.y + .28 * Math.sin(t * 6.4 + i * 3.14), .16);
      if (tn === 'laugh') i ? g.set(-.1, sh.y - .2, .26) : g.set(.1, sh.y - .02 + Math.sin(t * 16) * .03, .52);
      if (tn === 'clap') g.set(sd * (.035 + .17 * Math.pow(Math.abs(Math.sin(t * 3.4)), .6)), sh.y - .02, .32);
      if (tn === 'chicken') g.set(sd * .17, sh.y - .06 + Math.sin(t * 16) * .05, .1);
      if (tn === 'wiggle') g.set(sd * .3, sh.y - .02, .12);
      if (tn === 'yawn') i ? g.set(-.34, sh.y + .42, 0) : g.set(.05, sh.y + .13, .3);
      if (o.duel) { const [b, q] = holdOf(o.duel); if (!this.sb) { this.sb = V(...b); this.sd = V(...q); } if (!i) { const r = 1 - Math.exp(-dt * (o.duel.a === 'swing' ? o.duel.flat ? 34 : 13 : o.duel.a === 'parry' ? 30 : 11)); this.sb.lerp(V(...b), r); this.sd.lerp(V(...q), r).normalize(); if (o.duel.heavy && o.duel.a === 'wind') this.sb.x += Math.sin(t * 70) * .006; } h.position.copy(this.sb).addScaledVector(this.sd, i ? .02 : .24); this.hv[i].set(0, 0, 0); } else
      if (o.wrestle) { if (i) { g.copy(G.worldToLocal(o.wrestle.p.clone())); h.position.copy(g); this.hv[i].set(0, 0, 0); } else g.set(.2, sh.y - .06, .32); }
      if (o.reach && o.reach[i]) { g.copy(G.worldToLocal(o.reach[i].clone())); }
      const v = this.hv[i]; if (o.duel) v.set(0, 0, 0); else if (o.reach && o.reach[i]) { h.position.lerp(g, 1 - Math.exp(-dt * 13)); v.set(0, 0, 0); } else v.addScaledVector(g.sub(h.position), stiff * dt).multiplyScalar(Math.max(0, 1 - damp * dt)); if (v.lengthSq() > 64) v.setLength(8); h.position.addScaledVector(v, dt);
      const N = this.hn[i], U = V(0, 1, 0), bk = V(0, 0, -1), z = 1.18;
      if (o.wrestle && i) { const u = o.wrestle.up.clone().applyAxisAngle(U, -G.rotation.y); N.pose('grip').place(h.position, V(0, 0, 1).addScaledVector(u, .15), u.clone().negate(), 1.15 / k); } else
      if (o.duel) N.pose('grip').place(h.position, this.sd, Math.abs(this.sd.z) > .9 ? V(0, -.4, -1) : V(0, 0, -1), z); else
      if (o.cue && o.reach) { const f = o.cue.clone().applyAxisAngle(U, -G.rotation.y); i ? N.pose('grip').place(h.position, f, V(0, 1, -.35), 1.1 / k) : N.pose(o.style).place(h.position, f.setY(0), U, 1.05 / k); }
      else if (i === 0 && (o.mug || pose === 'drink')) N.pose('grip').place(h.position, U, bk, z); else if (i === 1 && o.stick && pose !== 'cheer' && !tn) N.pose('grip').place(h.position, U, bk, z);
      else { const f = o.reach || o.seat || tn === 'clap' || tn === 'laugh' ? V(-sd * .2, .1, 1) : h.position.clone().sub(sh).normalize(); if (o.wipe && !i) f.set(-.2, -.1, 1); N.pose(tn === 'clap' || tn === 'dance' || tn === 'wiggle' || pose === 'cheer' || pose === 'wave' ? 'splay' : 'relax').hang(h.position, f, o.wipe && !i ? V(-1, 0, 0) : V(-sd * .35, .5, .8), z); }
      const e = N.wrist, d = sh.distanceTo(e), c = sh.clone().add(e).multiplyScalar(.5), sag = d > .75 ? .01 : Math.max(.02, .2 - d * .22); c.y -= sag; c.x += sd * (tn === 'chicken' ? .3 + .1 * Math.sin(t * 16) : tn === 'wiggle' ? .12 : sag * .7); if (o.cue && o.reach) { c.copy(sh).lerp(e, i ? .5 : .42); c.y = i ? Math.max(c.y, e.y + .1) : (1.27) / k; } // elbow up, over the rail
      this.arm[i].set(sh, c, e); }
    this.mug.visible = pose === 'drink' || !!o.mug; if (this.mug.visible) { this.mug.position.copy(this.hand[0].position).add(V(-.05, -.02, 0)); this.mug.rotation.x = pose === 'drink' ? -1.0 : 0; }
    this.stick.visible = !!o.stick && !o.reach && pose !== 'cheer'; if (this.stick.visible) { this.stick.position.set(this.hand[1].position.x, .69, this.hand[1].position.z); }
    this.stick.quaternion.identity(); this.stick.scale.y = 1; if (o.duel) { this.stick.visible = true; this.stick.position.copy(this.sb).addScaledVector(this.sd, o.duel.flat ? .56 : .4); this.stick.scale.y = o.duel.flat ? 1 : .8; this.stick.quaternion.setFromUnitVectors(V(0, -1, 0), this.sd); }
    this.cig.visible = !!o.smoke; }
}
window.Animal = Animal; window.Noodle = Noodle;
}
