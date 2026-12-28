// Smoke rings: they drift slowly, grow, and break on the first face in the way. Knows nothing about rules.
{
const T = THREE, V = (x, y, z) => new T.Vector3(x, y, z), root = new T.Group(), list = [], up = V(0, 0, 1), geo = new T.TorusGeometry(1, .27, 12, 36);
View.scene.add(root);
window.Rings = { root, list,
  blow(at, dir, own, vape, from) { const mat = new T.MeshBasicMaterial({ color: vape ? '#ffc4e6' : '#f1e8df', transparent: true, opacity: 0, depthWrite: false }), m = new T.Mesh(geo, mat); m.renderOrder = 3; m.position.copy(at); m.quaternion.setFromUnitVectors(up, dir.clone().normalize()); m.scale.setScalar(.03); root.add(m); if (list.length > 11) this.kill(list[0]); list.push({ m, d: dir.clone().normalize(), t: 0, own, vape, from, r: Math.random() * 6 }); },
  kill(q) { const i = list.indexOf(q); if (i >= 0) list.splice(i, 1); root.remove(q.m); q.m.material.dispose(); },
  // s.people: { id, head }, s.hit(ring, person)
  step(dt, s) { for (const q of [...list]) { q.t += dt; const v = 1.9 * Math.exp(-q.t * .32), p = q.m.position; p.addScaledVector(q.d, v * dt); p.y += .02 * dt; const r = .035 + .125 * (1 - Math.exp(-q.t * 1.1)), w = Math.sin(q.t * 5 + q.r) * .09; q.m.scale.set(r * (1 + w), r * (1 - w), r * .8); q.m.rotateZ(dt * .5); q.m.material.opacity = .78 * Math.min(1, q.t * 7) * Math.min(1, Math.max(0, (3.8 - q.t) / 1.3));
    const h = s.people.find(o => o.id !== q.own && o.head.distanceTo(p) < .25 + r * .5); if (h) { for (let i = 0; i < 5; i++) View.addPuff(p.x + (Math.random() - .5) * .16, p.y + (Math.random() - .5) * .16, p.z + (Math.random() - .5) * .16, 1); this.kill(q); s.hit(q, h); } else if (q.t > 3.8) this.kill(q); } } };
}
