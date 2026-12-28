// Hit too many people and the sheriff comes with two deputies. He wants a word with you, and the word is a cue.
{
const T = THREE, F = Pool.FLOOR, V = (x, y, z) => new T.Vector3(x, y, z);
let men = [], N = null, wing = [[0, 0], [-.7, -.5], [-.7, .5]];
const next = p => { N.p = p; N.t = 0; N.said = 0; };
window.Law = { get on() { return !!N; }, get mine() { return !!N && N.mine; }, get phase() { return N && N.p; }, get men() { return men; }, get sheriff() { return men[0]; }, get id() { return N && N.id; },
  // o: { mine, id, at() -> where the troublemaker is, ready() -> he can be spoken to, fight(guest), npc() -> how the sheriff fights on somebody else's screen }
  start(o) { if (N) return false; men = LAW.map(q => q.id).map((id, i) => { const a = new Animal(id); a.floor = F; a.at(-7.4 - i * .35, i ? (i > 1 ? .3 : -.3) : 0, Math.PI / 2); return a; }); N = { p: 'in', t: 0, all: 0, ...o }; return true; },
  // the fight is over: win means the troublemaker beat him
  over(win) { if (!N || N.p === 'leave') return; N.win = win; next('end'); },
  stop() { for (const a of men) a.dispose(); men = []; N = null; },
  step(dt, s) { if (!N) return; N.t += dt; N.all += dt; const [b, ...dep] = men, at = N.at(), L = at && V(at.x, F + 1.1, at.z); if (!at && N.p !== 'leave') { next('leave'); }
    const by = (a, i) => { const c = Math.sin(b.rot), z = Math.cos(b.rot), [f, q] = wing[i]; return Posse.go(a, b.x + c * f - z * q, b.z + z * f + c * q, 2.9, dt); };
    if (N.p === 'in') { if (!N.said) { N.said = 1; s.sound('bell'); s.toast(N.mine ? 'The sheriff! He has heard about you' : 'The sheriff walks in', 3800); s.gang('cheer'); Bar.say(b, 'Everybody stay calm. This is the law.', 3); }
      const d = Math.hypot(at.x - b.x, at.z - b.z); if (d > 1.15) { const k = Bar.route({ x: b.x, z: b.z }, at).length > 1; Posse.go(b, at.x, at.z, N.t > 14 ? 3.6 : 2.7, dt); if (!k && d < 1.3) b.sp = 0; } else { b.sp = 0; next('talk'); Bar.say(b, 'You hit folks in my town. Now hit me.', 2.6); } dep.forEach((a, i) => by(a, i + 1)); }
    else if (N.p === 'talk') { b.sp = 0; b.rot = Math.atan2(at.x - b.x, at.z - b.z); dep.forEach((a, i) => by(a, i + 1)); if (N.t > 1.5) { if (!N.mine) next('fight'); else if (N.ready()) { if (Math.hypot(at.x - b.x, at.z - b.z) > 2) next('in'), N.said = 1; else { next('fight'); N.fight({ a: b, s: [b.x, b.z, 0, b.rot], law: 1 }); } } else if (N.all > 60) this.over(false); } }
    else if (N.p === 'fight') { for (const a of dep) { a.sp = 0; if (Math.hypot(a.x - b.x, a.z - b.z) < .8) by(a, dep.indexOf(a) + 1); a.rot = Math.atan2(at.x - a.x, at.z - a.z); if (!(a.poseT > 0)) a.act('clap', 1.2); } if (!N.mine && N.t > 90) this.over(false); }
    else if (N.p === 'end') { if (!N.said) { N.said = 1; if (N.win) { b.act('sad', 2.4); b.dizzy = 2.4; Bar.say(b, 'I never saw a thing. Boys, we are leavin\'.', 2.8); s.gang('laugh'); } else { men.forEach(a => a.act('cheer', 2.2)); Bar.say(b, 'Let that be a lesson. Peace restored.', 2.8); s.gang('cheer'); } } for (const a of men) a.sp = 0; if (N.t > 2.6) next('leave'); }
    else if (N.p === 'leave') { const k = men.map((a, i) => Posse.go(a, -7.5, i ? (i > 1 ? .25 : -.25) : 0, N.win ? 3.4 : 2.2, dt)); if (k.every(Boolean) || N.t > 12) { const d = N.done; this.stop(); d?.(); return; } }
    const f = N.p === 'fight' && (N.mine ? s.brawl && s.brawl.foe === b && s.brawl : null), npc = N.p === 'fight' && !N.mine && N.npc(); men.forEach((a, i) => { a.floor = F; a.g.visible = a.x > -7.15 && !s.hide; if (!i && f) { Bar.fighter(a, { brawl: f, cam: s.cam }, dt); return; }
      if (!i && npc) { const q = Math.min(1, dt * 10); a.sp = Math.min(2, Math.hypot(npc.x - a.x, npc.z - a.z) * 8); a.at(a.x + (npc.x - a.x) * q, a.z + (npc.z - a.z) * q, Math.atan2(npc.w[0] - npc.x, npc.w[1] - npc.z)); if (npc.pose.a === 'ko' || npc.pose.a === 'stun') a.dizzy = Math.max(a.dizzy || 0, .3); a.update(dt, { bac: 0, duel: npc.pose, look: V(npc.w[0], F + 1.1, npc.w[1]) }); return; }
      a.update(dt, { bac: 0, look: N.p === 'leave' ? null : L }); }); } };
}
