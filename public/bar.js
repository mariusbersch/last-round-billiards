// Life in the pub: who stands where, walking, bumping into things, guests, first-person paws.
{
const T = THREE, { L, W, R, FLOOR: F } = Pool, V = (x, y, z) => new T.Vector3(x, y, z), $ = id => document.getElementById(id);
const TX = L + 0.44, TZ = W + 0.44; // the closest you can stand to the table
const rects = [[0, 0, TX, TZ], [0, -3.15, 2.62, 0.72], [-4.25, -2.2, 0.62, 0.68]];
const discs = [-1.6, -0.55, 0.5, 1.55].map(x => [x, -2.3, 0.4]); for (const x of [-3, 3]) discs.push([x, 3.1, 0.58], [x - 0.62, 3.1, 0.38], [x + 0.62, 3.1, 0.38]);
function push(p) { for (const [x, z, a, b] of rects) { const dx = p.x - x, dz = p.z - z; if (Math.abs(dx) < a && Math.abs(dz) < b) { if (a - Math.abs(dx) < b - Math.abs(dz)) p.x = x + Math.sign(dx || 1) * a; else p.z = z + Math.sign(dz || 1) * b; } }
  for (const [x, z, r] of discs) { const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz) || 1; if (d < r) { p.x = x + dx / d * r; p.z = z + dz / d * r; } } p.x = Math.max(-4.25, Math.min(4.25, p.x)); p.z = Math.max(-3.5, Math.min(3.5, p.z)); return p; }
// nearest standing place to a point (for reaching into pockets and under the table)
const standAt = (x, z) => { const p = { x, z }; if (Math.abs(x) < TX + .02 && Math.abs(z) < TZ + .02) { if (TX - Math.abs(x) < TZ - Math.abs(z)) p.x = Math.sign(x || 1) * (TX + .03); else p.z = Math.sign(z || 1) * (TZ + .03); } return push(p); };
const stance = (x, z, dx, dz) => { const tx = dx ? ((dx > 0 ? -TX : TX) - x) / -dx : 9, tz = dz ? ((dz > 0 ? -TZ : TZ) - z) / -dz : 9, t = Math.min(tx > 0 ? tx : 9, tz > 0 ? tz : 9) + .03; return { x: x - dx * t, z: z - dz * t }; };
const cuts = (a, b) => { let t0 = 0, t1 = 1; for (const [p, d, h] of [[a.x, b.x - a.x, TX - .04], [a.z, b.z - a.z, TZ - .04]]) { if (Math.abs(d) < 1e-9) { if (Math.abs(p) >= h) return false; continue; } let u = (-h - p) / d, v = (h - p) / d; if (u > v) [u, v] = [v, u]; t0 = Math.max(t0, u); t1 = Math.min(t1, v); } return t0 < t1; };
const CR = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([a, b]) => ({ x: a * (TX + .04), z: b * (TZ + .04) })), dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
function route(a, b) { if (!cuts(a, b)) return [b]; let best = null, bl = 99; for (let i = 0; i < 4; i++) { if (cuts(a, CR[i])) continue; if (!cuts(CR[i], b)) { const l = dist(a, CR[i]) + dist(CR[i], b); if (l < bl) { bl = l; best = [CR[i], b]; } } for (const j of [(i + 1) % 4, (i + 3) % 4]) if (!cuts(CR[j], b)) { const l = dist(a, CR[i]) + dist(CR[i], CR[j]) + dist(CR[j], b); if (l < bl) { bl = l; best = [CR[i], CR[j], b]; } } } return best || [b]; }

const crew = [null, null], idle = [{ x: 1.2, z: 1.5 }, { x: -1.2, z: -1.4 }]; let orders = [null, null], lastTurn = '';
const keeper = new Animal('walrus').at(0.1, -3.42, 0); keeper.floor = F + .3; let guests = [], guests_ = null, all = [];
const seats = [[-1.6, -2.3, .76, .2], [1.55, -2.3, .76, -.35], [-2.38, 3.1, .52, 2.5], [2.38, 3.1, .52, -2.5], [3.62, 3.1, .52, -2.2]];
const LINES = {
  keeper: ['Leave your iron at the door. Cues are fine.', 'You drop a ball, you pick it up. House rule.', 'Had two tusks once. Then I had an opinion.', 'That table is level, partner. You are not.', 'Schnapps ain\'t a strategy. It\'s a lifestyle.', 'Last fella who cheated is holding up table three.'],
  guest: ['This town ain\'t big enough for both my eyes.', 'I once jumped a ball into my own soup.', 'I ain\'t drunk. The saloon is dancin\'.', 'Lost half my face on that table. Won the game.', 'Low on the white and she comes crawlin\' back.', 'I only rode in to use the phone. In 1994.', 'Bank it. Nobody respects a straight shot.', 'Horse left me. Took the house.', 'Doc says I got a week. Said that in spring.'],
  foul: ['Oof.', 'My dead grandma shoots better.', 'Go on, fetch!', 'Somebody shoot the poor thing.'], pot: ['Yeehaw!', 'Lucky varmint.', 'Smooth as whiskey!', 'Hot damn!'], fight: ['FIGHT! FIGHT!', 'Mind the bottles!', 'My money\'s on the ugly one!'], win: ['Drinks are on the winner!'], off: ['DUCK!', 'Mind the glasses!', 'It\'s makin\' a run for it!']
};
const JEERS = { dance: ['Dance, partner, dance!', 'This is my victory lap.', 'Yeehaw, loser!'], laugh: ['HAHAHA! What in tarnation?', 'Did your elbow sneeze?', 'Stop, my belly hurts!'], clap: ['Wow. Truly. Wow.', 'Somebody frame that shot.', 'Bravo, sharpshooter.'], chicken: ['Bok bok bok!', 'Yella-bellied chicken!', 'Draw already, coward!'], wiggle: ['Kiss my saddle!', 'Aim for the wiggle.', 'Distracted yet?'], yawn: ['Wake me when you pot one.', 'Is it still your turn?', 'I seen glaciers draw faster.'] };
const pick = a => a[Math.random() * a.length | 0];
const bub = document.createElement('div'); bub.id = 'bubble'; document.body.append(bub); let who = null, btime = 0;
function say(a, text, t = 3.2) { who = a; btime = t; jeer = false; bub.textContent = text; a.act('talk', Math.min(t, text.length * .05 + .3)); window.PoolSound?.('talk', a.id === 'walrus' ? 1 : 2 + a.id.length % 3); }
let table0 = null; function seatGuests(used) { // regulars keep their seats; whoever is playing has got up
  if (!table0) { const l = CAST.map(c => c.id).filter(id => id !== used[0]).sort(() => Math.random() - .5); table0 = seats.map((s, i) => l[i]); guests = seats.map((s, i) => { const a = new Animal(l[i]); a.at(s[0], s[1], s[3]); a.g.rotation.y = s[3]; return { a, s, away: false }; }); guests_ = guests; }
  all = guests_; for (const g of all) { g.away = used.includes(g.a.id); g.a.g.visible = !g.away; } guests = all.filter(g => !g.away); }

// ---- first-person paws
const paws = new T.Group(); View.scene.add(paws); let pn = null, pid = '';
function paw(id) { if (id === pid) return; pid = id; paws.clear(); const c = CAST.find(c => c.id === id) || CAST[0], m = View.toon(c.c), sl = View.toon(c.shirt); pn = [0, 1].map(i => { return { h: new T.Object3D(), hand: new Hand(c.c, i ? 1 : -1, paws), n: new Noodle(.029, sl, paws, 14, 14), v: V(0, 0, 0) }; }); pn[0].h.position.set(.2, -.3, -.4); pn[1].h.position.set(-.2, -.3, -.4); const mug = pn.mug = new T.Group(); for (const [r, y, l, k] of [[.04, 0, .1, '#f2a93b'], [.044, .055, .02, '#fffaf0']]) { const q = new T.Mesh(new T.CylinderGeometry(r, r * .92, l, 18), View.toon(k)); q.position.y = y; mug.add(q); } paws.add(mug); }

let jeer = false;
// a spot in front of someone, away from the table, to see all of them
const front = a => { const e = { x: a.x, z: a.z }, side = Math.abs(a.x) / TX > Math.abs(a.z) / TZ; if (Math.abs(a.x) > TX + .8 || Math.abs(a.z) > TZ + .8) { e.x += a.x > 0 ? -1.4 : 1.4; e.z += a.z > 0 ? -.9 : .9; } else if (side) { e.x += Math.sign(a.x) * 1.85; e.z += .3; } else if (a.z > 0) { e.z += 1.85; e.x += .3; } else { e.x += a.x > 0 ? -1.7 : 1.7; e.z -= .75; } e.x = Math.max(-4.3, Math.min(4.3, e.x)); e.z = Math.max(-2.35, Math.min(3.6, e.z)); return V(e.x, F + 1.05, e.z); };
// your own bridge hand on the table
const bg = new T.Group(); View.scene.add(bg); let bh = null, ba = null, bk = '';
function bridge(b) { bg.visible = !!b; if (!b) return; if (b.id !== bk) { bk = b.id; bg.clear(); const q = CAST.find(q => q.id === b.id) || CAST[0]; bh = new Hand(q.c, 1, bg); ba = new Noodle(.031, View.toon(q.shirt, { side: T.DoubleSide }), bg, 18, 18); }
  const { x, y, dx, dy, l, el, surf } = b, f = V(dx, 0, -dy), lf = V(-dy, 0, -dx), at = V(x - dx * l, R + l * el + (b.b || 0) * R * .7, -(y - dy * l)); bh.cut(b.lf || ''); const wide = b.style === 'raised' ? 2.1 : 1; bh.pose(b.style).place(at, f, V(0, 1, 0)); const e = at.clone().addScaledVector(f, -.62).addScaledVector(lf, .2 * wide).setY(surf + .07 * wide), s = at.clone().addScaledVector(f, -1.0).addScaledVector(lf, .34 * wide).setY(surf + .3); ba.set(s, e, bh.wrist); }
window.Bar = {
  bg, whack: 0,
  bonk(a, line) { a.dizzy = 2.6; a.act('sad', 1.1); a.lv[0] -= 9; if (line) say(a, pick(['Ow! My good eye!', 'You hit like a tumbleweed!', 'Do that again and I\'m callin\' the horse.', 'That was my drinkin\' arm!', 'I had that comin\'.']), 2.6); },
  front, taunts: Object.keys(JEERS), get line() { return bub.textContent; },
  taunt(seat, k, line) { const a = crew[seat]; if (!a || !JEERS[k]) return; who = a; btime = 2.6; jeer = true; bub.textContent = JEERS[k][line % JEERS[k].length]; a.act(k, 2.5); if (Math.random() < .5) guests.forEach(g => Math.random() < .4 && g.a.act('laugh', 1.6)); },
  avoid(p, seat) { crew.forEach((a, i) => { if (!a || i === seat) return; const dx = p.x - a.x, dz = p.z - a.z, d = Math.hypot(dx, dz) || .01; if (d < .55) { p.x = a.x + dx / d * .55; p.z = a.z + dz / d * .55; } }); },
  push, stance, standAt, say, keeper, crew, get guests() { return guests; },
  react(k) { const g = pick(guests); if (g) say(g.a, pick(LINES[k]), 2.4); if (k !== 'foul' && k !== 'off') guests.forEach(q => q !== g && Math.random() < .5 && q.a.act('cheer', 1.1)); },
  order(i, x, z) { return new Promise(r => { orders[i] = { x, z, r }; setTimeout(() => { if (orders[i]?.r === r) orders[i] = null; r(); }, 9000); }); },
  // what can be done from here
  near(p) { const o = []; if (Math.abs(p.x) < 2.7 && p.z < -1.55) o.push('bar'); if (Math.hypot(p.x + 4.25, p.z + 2.2) < 1.3) o.push('music'); if (Math.abs(p.x) < TX + .4 && Math.abs(p.z) < TZ + .4) o.push('table'); let g = null, d = 1.25; for (const q of guests) { const e = Math.hypot(q.s[0] - p.x, q.s[1] - p.z); if (e < d) { d = e; g = q; } } return { o, guest: g }; },
  all: () => all, near2(p) { return Math.abs(p.x) < 2.7 && p.z < -1.55; }, chat(g) { say(g ? g.a : keeper, pick(LINES[g ? 'guest' : 'keeper']), 4); },
  update(dt, t, c) { // c: { ids, G, sim, me, walk, my, remote, aim, hide, cueBall, menu, fp, cam, guest }
    const ids = c.ids; seatGuests(ids.filter(Boolean)); const G = c.G;
    for (let i = 0; i < 2; i++) { if (crew[i] && crew[i].id !== ids[i]) { crew[i].dispose(); crew[i] = null; } if (!crew[i] && ids[i]) { crew[i] = new Animal(ids[i]); const g = i && all.find(g => g.a.id === ids[i]), p = g ? push({ x: g.s[0], z: g.s[1] + (g.s[1] < 0 ? .5 : -.4) }) : idle[i]; crew[i].at(p.x, p.z, i ? 0 : Math.PI); } }
    const k = G ? G.turn + ':' + G.n : ''; if (G && k !== lastTurn && !c.sim) { lastTurn = k; const w = 1 - G.turn, a = crew[G.turn]; if (a) idle[w] = { x: a.x > 0 ? -1.15 : 1.15, z: a.z > 0 ? -1.42 : 1.42 }; }
    crew.forEach((a, i) => { if (!a) return; a.ready = false; const p = G ? G.pl[i] : c.guest, o = { bac: p ? p.bac : 0, smoke: p && p.calm > 0, look: c.cueBall }; let goal = null, face = null; const active = G && G.turn === i && G.over === null;
      a.hn[0].cut(p && p.lf || ''); if (c.mini && i === 0) { if (!c.mini.both) a.g.visible = false; return; }
      a.floor = F; if (c.duel) { const s = i === c.left ? 1 : -1, f = c.duel.f[i], q = 1 - Math.exp(-dt * 10), lunge = f.a === 'swing' || f.a === 'recover' ? .2 : f.a === 'hurt' || f.a === 'ko' ? -.16 : 0; a.g.visible = true; a.sp = 0; a.at(a.x + (s * (.62 - lunge) - a.x) * q, a.z + (2.2 - a.z) * q, -s * Math.PI / 2); if (f.a === 'stun' || f.a === 'ko') a.dizzy = Math.max(a.dizzy || 0, .3); const e = crew[1 - i]; a.update(dt, { bac: 0, duel: f, look: e ? V(e.x, F + 1, e.z) : null }); return; }
      if (c.menu) { if (i === 0) { a.at(1.0, 1.55, .22); a.sp = 0; a.g.visible = true; a.update(dt, { ...o, look: c.cam.position }); } else { a.g.visible = false; } return; }
      a.g.visible = i !== c.hide; const jeering = a.poseT > 0 && JEERS[a.pose];
      if (c.view && i !== c.hide && !active && !orders[i] && !jeering) { // whoever is waiting stands where you can see them
        const v = c.view, f = Math.atan2(a.x - v.x, a.z - v.z) - v.ang, off = Math.atan2(Math.sin(f), Math.cos(f)); if (Math.abs(off) > .55 || Math.abs(off) < .06) { const h = v.ang + (off > 0 ? .3 : -.3), sx = Math.sin(h), sz = Math.cos(h), q = stance(v.x, v.z, -sx, -sz); idle[i] = push({ x: q.x + sx * .2, z: q.z + sz * .2 }); } }
      if (c.walk && i === c.walk.seat) { a.sp = c.my.sp; a.at(c.my.x, c.my.z, c.my.face); o.reach = c.my.carry ? [V(a.x + Math.sin(a.rot) * .34 + Math.cos(a.rot) * .06, F + .72, a.z + Math.cos(a.rot) * .34), V(a.x + Math.sin(a.rot) * .34 - Math.cos(a.rot) * .06, F + .72, a.z + Math.cos(a.rot) * .34)] : null; if (o.reach) o.look = null; }
      else if (c.remote && c.remote.w && i !== c.me) { const w = c.remote.w, d = Math.hypot(w[0] - a.x, w[1] - a.z), f = Math.min(1, dt * 10); a.sp = Math.min(3, d * 10); a.at(a.x + (w[0] - a.x) * f, a.z + (w[1] - a.z) * f, w[2]); }
      else { if (orders[i]) goal = orders[i]; else if (active && c.aim && !c.sim) { goal = stance(c.aim.x, -c.aim.y, c.aim.dx, -c.aim.dy); if (!c.own) goal = push({ x: goal.x - c.aim.dy * .24, z: goal.z - c.aim.dx * .24 }); /* beside the cue, not on it */ face = Math.atan2(c.aim.dx, -c.aim.dy); } else if (active && c.sim) { goal = a; } else goal = idle[i];
        const d = dist(a, goal); if (d > .06) { const w = route(a, goal)[0], e = dist(a, w) || 1, v = Math.min(orders[i] ? 2.3 : 2.6, d * 6 + .3), st = Math.min(e, v * dt); a.x += (w.x - a.x) / e * st; a.z += (w.z - a.z) / e * st; if (d > .2) a.rot = Math.atan2(w.x - a.x, w.z - a.z); a.sp += (v - a.sp) * Math.min(1, dt * 10); if (!orders[i]) { const u = { x: a.x, z: a.z }; push(u); a.x = u.x; a.z = u.z; } }
        else { a.sp = 0; if (orders[i]) { const r = orders[i].r; orders[i] = null; r(); } else if (c.cueBall) a.rot = face ?? Math.atan2(c.cueBall.x - a.x, c.cueBall.z - a.z); }
        const busy = a.poseT > 0 && a.pose !== 'talk' && a.pose !== 'wave';
        if (face !== null && d < .35 && c.aim && !busy) { const { x, y, dx, dy, pull } = c.aim, at = l => V(x - dx * l, R + l * c.aim.el, -(y - dy * l)); o.reach = [at(c.aim.l), at(1.27 + pull * .26)]; o.cue = V(dx, c.aim.el, -dy).normalize(); o.style = c.aim.style; }
        a.ready = !!o.reach && !jeering; // really holding the cue at the ball
        o.stick = !!G && !o.reach && !orders[i] && !(G.carry && active); if (G && G.carry && active && !c.sim) { o.stick = false; o.reach = [V(a.x + Math.sin(a.rot) * .34, F + .72, a.z + Math.cos(a.rot) * .34), null]; } }
      if (jeering) { a.sp = 0; const e = c.walk && i !== c.walk.seat && c.fp ? c.cam.position : front(a); a.rot = Math.atan2(e.x - a.x, e.z - a.z); o.look = e; }
      a.update(dt, o); });
    if (c.menu) bridge(c.bridge); if (c.menu && !ids[0]) return;
    const M = c.mini; if (M) M.crowd(dt, crew[0]);
    if (M && M.c.foe.a === keeper) keeper.floor = F; else { keeper.floor = F + .3; keeper.z = -3.42; keeper.rot = 0; keeper.update(dt, { wipe: true, look: c.walk ? V(c.my.x, .2, c.my.z) : c.cueBall }); keeper.x = Math.sin(t * .22) * 1.1; }
    for (const g of guests) { if (M) { if (M.c.foe.a === g.a) continue; g.a.g.visible = !(M.clear && g.s[0] < -2) && !(M.title === 'Knife game' && g.s[0] < -2) && !(M.title === 'Beer sliding' && g.s[1] < 0 && g.s[0] > 0); if (!g.a.g.visible) continue; } else { g.a.at(g.s[0], g.s[1], g.s[3]); g.a.g.visible = true; } const d = c.walk ? Math.hypot(c.my.x - g.s[0], c.my.z - g.s[1]) : 9; g.a.update(dt, { seat: g.s[2] - .02, bac: 1.1 + (g.s[0] > 0 ? .7 : 0), mug: g.s[0] < 0, smoke: g.s[0] > 2, look: d < 1.8 ? V(c.my.x, .3, c.my.z) : c.cueBall }); if (g.s[0] > 2 && Math.random() < dt * .7) View.addPuff(g.s[0], F + 1.55, g.s[1] - .3); }
    if (Math.random() < dt * .05 && guests.length) pick(guests).a.act('drink');
    crew.forEach((a, i) => { const p = G ? G.pl[i] : c.guest; if (a && p && p.calm > 0 && a.g.visible && Math.random() < dt * 1.2) View.addPuff(a.x + Math.sin(a.rot) * .3, F + a.top - .35, a.z + Math.cos(a.rot) * .3); });
    // speech bubble follows its speaker
    btime -= dt; if (who && btime > 0 && !c.menu && !c.pip) { const p = V(who.x, who.g.position.y + who.top + (who.id === 'walrus' ? .15 : .25), who.z); p.project(c.cam); const seen = p.z < 1 && Math.abs(p.x) < 1.05 && Math.abs(p.y) < 1.2, on = seen || jeer; if (!seen) { p.x = p.z < 1 ? Math.sign(p.x) : 0; p.y = .5; } bub.style.opacity = on ? 1 : 0; if (on) bub.style.transform = `translate(-50%,-100%) translate(${Math.max(110, Math.min(innerWidth - 110, (p.x + 1) / 2 * innerWidth))}px,${Math.max(170, (1 - p.y) / 2 * innerHeight)}px)`; } else bub.style.opacity = 0;
    // paws
    paws.visible = !!(c.walk && c.fp && !c.menu && !c.duel && !c.mini); if (paws.visible) { paw(ids[c.walk.seat]); paws.position.copy(c.cam.position); paws.quaternion.copy(c.cam.quaternion); const b = Math.min(1, c.my.sp / 1.5), ph = c.my.ph, dr = crew[c.walk.seat]?.pose === 'drink' && crew[c.walk.seat].poseT > 0;
      pn[1].hand.cut(c.lf || ''); pn.forEach((q, i) => { const s = i ? -1 : 1, g = c.my.carry ? V(s * .05, -.185, -.43) : dr && !i ? V(.03, -.1, -.3) : V(s * .27, -.25 + Math.sin(ph + i * 3.14) * .035 * b, -.46 - Math.cos(ph + i * 3.14) * .07 * b); q.v.addScaledVector(g.sub(q.h.position), 150 * dt).multiplyScalar(Math.max(0, 1 - 11 * dt)); q.h.position.addScaledVector(q.v, dt); if (dr && !i) q.hand.pose('grip').place(q.h.position, V(0, 1, 0), V(0, 0, 1)); else q.hand.pose('relax').hang(q.h.position, V(-s * (c.my.carry ? .3 : .12), .12, -1), V(-s * (c.my.carry ? .1 : .7), 1, 0)); q.n.set(V(s * .34, -.55, .05), V(s * .36, -.42, -.2), q.hand.wrist); });
      if (!pn.cue) { pn.cue = new T.Mesh(new T.CylinderGeometry(.008, .014, 1.1, 12), View.toon('#c98f4a')); paws.add(pn.cue); } pn.cue.visible = this.whack > 0; if (this.whack > 0) { this.whack -= dt; const w = 1 - this.whack / .42, u = w < .35 ? w / .35 : 1 - (w - .35) / .65, an = w < .35 ? 1.1 * u : 1.1 - (w - .35) / .3 * 2.6, d = V(-.25, Math.cos(an * .9), -Math.sin(1.2 - an)).normalize(), at = V(.16, -.2, -.42); pn.cue.position.copy(at).addScaledVector(d, .42); pn.cue.quaternion.setFromUnitVectors(V(0, 1, 0), d); pn[0].h.position.copy(at); pn[0].v.set(0, 0, 0); }
      pn.mug.visible = dr; pn.mug.position.copy(pn[0].h.position).add(V(-.045, 0, 0)); pn.mug.rotation.x = .5; }
    bridge(c.bridge);
  },
  carryPos(c) { if (c.fp && c.walk) return V(0, -.15, -.45).applyQuaternion(c.cam.quaternion).add(c.cam.position); const a = crew[c.seat]; return a ? V(a.x + Math.sin(a.rot) * .36, F + .8, a.z + Math.cos(a.rot) * .36) : V(0, -9, 0); }
};
}
