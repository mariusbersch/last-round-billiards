// Rules, drinking, input, computer opponent, online play.
{
const { Sim, R, L, W, DT, pockets } = Pool, $ = id => document.getElementById(id), rnd = Math.random;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, TAU = Math.PI * 2;
const store = { get(k) { try { return sessionStorage.getItem(k); } catch { return null; } }, set(k, v) { try { sessionStorage.setItem(k, v); } catch {} } };
const cid = store.get('cid') || Math.random().toString(36).slice(2, 12); store.set('cid', cid);

// ---- state. G is plain JSON: it is what gets saved and sent to the other player.
let G = null, mode = null, meSeat = 0; // mode: ai | hot | solo | net
let sim = null, live = null, liveT = 0, evI = 0, after = null; // a shot being played back
let yaw = 0, pitch = 0.42, zoom = 1, top = false, power = 0, tip = { a: 0, b: 0 }, time = 0, remote = null, dragCue = false, thinking = 0;
let eyeOn = false; // crouching closes one eye: zoomed in, steadier, no double vision, but dark at the sides
let camT = 0, jeerAt = 0, aiJeer = 14; const heard = {};
let lines = true, spot = null, dotP = null; try { lines = localStorage.getItem('lines') !== 'off'; } catch {}
let lift = 0, walking = false, fp = true, crouch = false, hd = Math.PI, lookUp = -.15, tab = null, picking = 0, room0 = false;
let an = [0, 1].map(i => { let v = null; try { v = localStorage.getItem('animal' + i); } catch {} return CAST.some(c => c.id === v) ? v : ['fox', 'bear'][i]; });
let br = [0, 1].map(i => { let v = null; try { v = localStorage.getItem('bridge' + i); } catch {} return BRIDGES.some(b => b.id === v) ? v : 'open'; });
const my = { x: 1.6, z: 2.6, face: Math.PI, sp: 0, ph: 0, carry: false }, guest = { name: 'You', bac: 0, coins: 0, calm: 0, lf: '' }, joy = { x: 0, y: 0 }, keys = {};

function rack() {
  const p = [[-L / 2, 0, 1]], order = [1, 9, 2, 10, 8, 3, 4, 14, 11, 12, 13, 6, 15, 5, 7], at = Array(16);
  let k = 0; for (let r = 0; r < 5; r++) for (let c = 0; c <= r; c++) at[order[k++]] = [L / 2 + r * (R * 1.7320508 + 1e-4) + rnd() * 1e-4, (c - r / 2) * (2 * R + 2e-4) + (rnd() - .5) * 1e-4, 1];
  for (let i = 1; i < 16; i++) p.push(at[i]); return p;
}
const player = (name, id, animal, bridge = 'open') => ({ name, id, an: animal, br: bridge, lf: '', group: null, bac: 0, coins: 0, calm: 0, dry: 0, burn: 0 });
const RULE = { any: 'Foul? The white goes anywhere on the table', line: 'Foul? The white goes on the line' };
const fresh = (pl, turn = 0, n = 1, tb = pickTable(), rule = rnd() < .5 ? 'any' : 'line') => ({ n, turn, pl, tb, rule, fight: 0, balls: rack(), brk: true, hand: 1, drank: false, smoked: false, haze: 0.25, over: null, fetch: null, carry: false, msg: (pl[1] ? 'House rule tonight: ' + (rule === 'any' ? 'after a foul the white goes anywhere. ' : 'after a foul the white goes on the line. ') : Pool.table(tb).name + '. ') + pl[turn].name + ' breaks', rep: null });
let tbl = 'mix'; try { tbl = localStorage.getItem('table') || 'mix'; } catch {}
function pickTable() { return tbl === 'mix' ? Pool.TABLES[rnd() * Pool.TABLES.length | 0].id : Pool.table(tbl).id; }
const behind = i => { const a = G.pl[i], b = G.pl[1 - i]; return b && a.group !== null ? left(G.balls, a.group) - left(G.balls, b.group) : 0; };
const cur = () => G.pl[G.turn], mine = () => G && G.over === null && !sim && !G.fight && (mode === 'hot' || mode === 'solo' || G.turn === meSeat);
const seatMe = () => mode === 'hot' && G ? G.turn : meSeat > 1 ? 0 : meSeat, canShoot = () => mine() && !G.fetch && !G.carry && !walking;
const groupOf = i => i === 0 || i === 8 ? null : i < 8 ? 0 : 1;
const left = (balls, g) => balls.filter((b, i) => b[2] && groupOf(i) === g).length;

// ---- drinking. Up to ~0.9 helps, past it hurts.
const loose = p => p.bac < 0.25 ? p.bac / 0.25 : p.bac < 0.95 ? 1 : clamp(1.45 - p.bac * 0.47, 0, 1);
const spinMax = p => 0.56 * (1 + 0.35 * loose(p)), powMax = p => 8.6 * (1 + 0.1 * loose(p));
const swayAmp = p => (0.0011 + 0.016 * Math.pow(clamp(p.bac - 0.75, 0, 3), 1.25)) * (p.calm > 0 ? 0.3 : 1) * (1 + .22 * (p.lf || '').length) * (crouch && mine() ? 0.6 : 1);
const sway = (p, t) => swayAmp(p) * (0.6 * Math.sin(t * 1.25) + 0.3 * Math.sin(t * 2.17 + 1) + 0.22 * Math.sin(t * 3.4 + 2) + 0.05 * Math.sin(t * 9.1) * Math.sin(t * 1.7)) + tremor(p, t) + daze(p, t);
const daze = (p, t) => { const i = G ? G.pl.indexOf(p) : -1, d = i < 0 ? 0 : clamp((stun[i] - t) / 4.5, 0, 1); return d ? d * .016 * (Math.sin(t * 13) + .6 * Math.sin(t * 21 + 1)) : 0; }; // just got something thrown at your head
// go too long without a drink and the shakes come, in waves: wait for a quiet moment, light one, or have a beer
const shakes = p => clamp(((p.dry || 0) - 2) / 3, 0, 1) * (p.calm > 0 ? .5 : 1);
const tremor = (p, t) => { const s = shakes(p); if (!s) return 0; const w = .5 + .5 * Math.sin(t * 1.9 + Math.sin(t * .7)); return s * (.0008 + .011 * w * w * w) * (Math.sin(t * 31) * .6 + Math.sin(t * 47 + 1) * .4); };
const guideLen = p => (1 - .5 * shakes(p)) * 3 * clamp(1 - 0.36 * Math.max(0, p.bac - 0.6), 0.07, 1);
const mood = p => (p.bac < 0.25 ? p.dry > 2 ? 'The shakes' : p.dry > 0 ? 'Thirsty' : 'Sober' : p.bac < 0.95 ? 'Loose' : p.bac < 1.6 ? 'Tipsy' : p.bac < 2.3 ? 'Drunk' : 'Seeing double') + (p.calm > 0 ? ', steady hands' : '');

function guide(x, y, dx, dy) { // first thing a ball travelling from x,y would touch
  let best = { d: 9 }; const lx = dx > 0 ? (L - R - x) / dx : dx < 0 ? (-L + R - x) / dx : 9, ly = dy > 0 ? (W - R - y) / dy : dy < 0 ? (-W + R - y) / dy : 9;
  best.d = Math.min(lx, ly); best.x = x + dx * best.d; best.y = y + dy * best.d;
  G.balls.forEach((b, i) => { if (!i || !b[2]) return; const ex = b[0] - x, ey = b[1] - y, k = ex * dx + ey * dy, h2 = ex * ex + ey * ey - k * k; if (k <= 0 || h2 >= 4 * R * R) return; const d = k - Math.sqrt(4 * R * R - h2);
    if (d < best.d) { const gx = x + dx * d, gy = y + dy * d, ox = (b[0] - gx) / (2 * R), oy = (b[1] - gy) / (2 * R), s = dx * oy - dy * ox > 0 ? 1 : -1, cos = dx * ox + dy * oy; best = { d, x: gx, y: gy, i, bx: b[0], by: b[1], ox, oy, tx: s * oy, ty: -s * ox, cos, sin: Math.sqrt(1 - Math.min(1, cos * cos)) }; } });
  return best; }

// how the cue lies and where the bridge hand goes: on the cloth, on the rail, or up on its fingertips for jumps
function lay(x, y, dx, dy, lift, br, low) { const nx = dx < 0 ? (L - x) / -dx : dx > 0 ? (L + x) / dx : 9, ny = dy < 0 ? (W - y) / -dy : dy > 0 ? (W + y) / dy : 9, dn = Math.min(nx, ny), up = lift > .2; let el = Math.max(.052, up ? Math.tan(lift * Math.PI / 3) : lift * 1.05), l = up ? clamp((.085 - R) / el, .088, .3) : low ? clamp(dn - .07, .22, .36) : .22, surf = 0, need = up ? .082 : .04;
  if (low && !up) el = .0116 / l; // down low the bridge moves back, so you can see the white
  if (l > dn - .02) { surf = .046; l = clamp(l, Math.max(.17, dn + .045), dn + .16); el = Math.max(el, (surf + need - R) / l); } return { el, l, surf, style: up ? 'raised' : br || 'open' }; }

// jump shots: work out the flight from the real physics so you can see where the white comes down
let fk = '', fv = null, ft = 0; function flight(x, y, dx, dy, v, a, b, s) { const k = [G.n, x, y, dx, dy, v, a, b, s].map(n => n.toFixed(3)).join(); if (fv && (k === fk || time - ft < .045)) return fv; fk = k; ft = time; const q = new Sim(G.balls.map((p, i) => i ? p : [x, y, 1]), G.tb), c = q.b[0], pts = []; q.strike(dx, dy, v, a, b, s); let land = null, up = 0, lx = x, ly = y, lz = 0;
  while (q.t < 1.6 && c.on && !c.off && q.first < 0) { q.step(); if (c.z > .004) up = 1; else if (up && !land && c.z <= 0) land = { x: c.x, y: c.y }; if (Math.hypot(c.x - lx, c.y - ly, c.z - lz) > .034) { pts.push([c.x, c.y, c.z]); lx = c.x; ly = c.y; lz = c.z; if (pts.length > 88) break; } } return fv = { pts, land, hit: q.first, x: c.x, y: c.y, off: c.off || c.z > .046 && Math.abs(c.x) > L }; }

// ---- rules
function resolve(g, s) {
  const o = JSON.parse(JSON.stringify(g)), me = o.pl[o.turn], op = o.pl[1 - o.turn], solo = !op, pre = g.balls, off = s.left, pots = s.potted.filter(i => i).concat(off.includes(8) ? [8] : []);
  const cleared = me.group !== null && left(pre, me.group) === 0, fg = s.first < 0 ? null : groupOf(s.first);
  o.balls = s.pos(); o.n++; o.brk = false; o.hand = 0; o.drank = o.smoked = false; o.rep = null; o.act = ''; o.fetch = null; o.carry = false;
  if (me.calm) me.calm--; if (!me.calm) me.burn = 0;
  let foul = '';
  if (s.potted.includes(0)) foul = 'White ball down';
  else if (off.includes(0)) foul = 'The white flew off the table';
  else if (off.length) foul = 'Ball off the table';
  else if (s.first < 0) foul = 'Hit nothing';
  else if (!solo && !g.brk && (me.group === null ? s.first === 8 : cleared ? s.first !== 8 : fg !== me.group)) foul = 'Wrong ball first';
  else if (!pots.length && !s.railAfter && !g.brk) foul = 'No rail after contact';
  const spot = i => { let x = L / 2; while (o.balls.some((b, j) => j !== i && b[2] && (b[0] - x) ** 2 + b[1] ** 2 < 4 * R * R)) x += 0.004; o.balls[i] = [x, 0, 1]; };
  let m = [];
  if (pots.includes(8)) {
    if (g.brk) { spot(8); m.push('Eight goes back on its spot'); }
    else if (solo) { if (left(o.balls, 0) + left(o.balls, 1)) spot(8); }
    else { const win = !foul && cleared; o.over = win ? o.turn : 1 - o.turn; o.msg = (win ? me : op).name + ' wins' + (win ? '!' : '. The eight went down ' + (cleared ? 'on a foul' : 'too early')); return o; }
  }
  if (!solo && me.group === null && !g.brk && !foul) { const f = pots.find(i => i !== 8); if (f) { me.group = groupOf(f); op.group = 1 - me.group; m.push(me.name + ' has ' + (me.group ? 'stripes' : 'solids')); } }
  const good = pots.filter(i => i !== 8 && (solo || me.group === null || groupOf(i) === me.group));
  if (!foul) me.coins += good.length;
  if (solo) { if (!left(o.balls, 0) && !left(o.balls, 1) && !o.balls[8][2]) { o.over = 0; o.msg = 'Table cleared!'; return o; } }
  if (foul) { m.unshift(foul); o.hand = g.rule === 'line' && !solo ? 3 : 2; if (o.hand === 3 && o.balls[0][2]) o.balls[0] = onLine(o.balls, o.balls[0][1]); const c = s.b[0]; // the white stays where it fell until somebody fetches it
    if (!o.balls[0][2]) o.fetch = c.on ? { x: +c.x.toFixed(4), y: +c.y.toFixed(4), z: +c.z.toFixed(4), pocket: false } : { x: c.hole.x, y: c.hole.y, z: -.05, pocket: true }; }
  const stay = solo || (!foul && good.length);
  o.haze = clamp(o.haze * 0.93, 0.12, 1);
  if (!stay || solo) me.bac = Math.max(0, me.bac - 0.07);
  me.dry = me.bac < .25 ? Math.min(5, (me.dry || 0) + 1) : 0; if (me.dry === 3) m.push(me.name === 'You' ? 'Your hands start shaking. You need a drink' : me.name + ' gets the shakes');
  if (!stay) { o.turn = 1 - o.turn; m.push(o.fetch ? op.name + ' fetches the white' : foul ? op.name + (o.hand === 3 ? ' puts the white on the line' : ' places the white') : op.name + "'s turn"); } else if (good.length && !m.length) m.push(good.length > 1 ? good.length + ' balls down!' : ['Nice pot', 'In it goes', 'Clean'][o.n % 3]);
  o.msg = m.join('. '); return o;
}
function freeSpot(b) { for (let k = 0; k < 400; k++) { const x = -L / 2 + (k % 20) * 0.03 * (k % 2 ? 1 : -1), y = ((k / 20 | 0) * 0.03) * (k % 4 < 2 ? 1 : -1); if (fits(b, x, y, 2)) return [x, y, 1]; } return [-L / 2, 0, 1]; }
function onLine(b, y) { for (let k = 0; k < 90; k++) { const v = clamp(y, -W + .04, W - .04) + (k % 2 ? 1 : -1) * (k >> 1) * .014; if (fits(b, -L / 2, v, 3)) return [-L / 2, +v.toFixed(5), 1]; } return freeSpot(b); }
function spotNear(b, x, y, hand) { if (hand === 3) return onLine(b, y); let best = freeSpot(b), bd = 9; for (let i = -19; i < 20; i++) for (let j = -9; j < 10; j++) { const u = i * .06, v = j * .06, d = Math.hypot(u - x, v - y); if (d < bd && fits(b, u, v, 2)) { bd = d; best = [+u.toFixed(5), +v.toFixed(5), 1]; } } return best; }
const fits = (b, x, y, hand) => Math.abs(x) < L - R - .002 && Math.abs(y) < W - R - .002 && (hand !== 1 || x <= -L / 2 + 1e-6) && (hand !== 3 || Math.abs(x + L / 2) < 1e-4) && !b.some((q, i) => i && q[2] && (q[0] - x) ** 2 + (q[1] - y) ** 2 < 4.05 * R * R);

// ---- shooting: the outcome is computed at once, then everyone watches the same playback
function shoot(dx, dy, v, a, b, el = 0) {
  v *= 1 + (rnd() - .5) * .02; a += (rnd() - .5) * .02; b += (rnd() - .5) * .02; { const w = (rnd() + rnd() - 1) * .0008, l = Math.hypot(dx - dy * w, dy + dx * w); [dx, dy] = [(dx - dy * w) / l, (dy + dx * w) / l]; } // no two strokes are quite the same
  const pre = G.balls.map(p => p.slice()), sh = [dx, dy, v, a, b, el].map(n => +n.toFixed(6)), s = new Sim(pre, G.tb); s.strike(...sh); s.run();
  const next = resolve(G, s); next.rep = { pre, sh }; send(next); play(next);
}
function play(next) { clearMarks(); sim = new Sim(next.rep.pre, next.tb); sim.strike(...next.rep.sh); live = 0; liveT = 0; evI = 0; after = next; G.balls = next.rep.pre; power = 0; lift = 0; drawLift(); toast(''); hud(); }
function finish() { const shooter = G.turn, wasFoul = after.hand === 2, pots = sim.potted.length, flew = sim.left.length; G = after; after = null; sim = null; tip.a = tip.b = 0; drawTip(); arrive(); save(); const A = Bar.crew[shooter], O = Bar.crew[1 - shooter]; if (G.over !== null) { Bar.crew[G.over]?.act('cheer', 5); Bar.crew[1 - G.over]?.act('sad', 5); Bar.react('win'); } else if (wasFoul) { A?.act('sad', 2); O?.act('cheer', 1.2); if (mode === 'ai' && shooter === 0 && rnd() < .65) setTimeout(() => aiTaunt(['laugh', 'clap', 'chicken'][rnd() * 3 | 0]), 500); else Bar.react(flew ? 'off' : 'foul'); } else if (pots) { A?.act('cheer', 1.3); if (rnd() < .5) Bar.react('pot'); } if (queued) { const q = queued; queued = null; adopt(q); } }
function arrive() { toast(G.msg, G.over !== null ? 0 : G.brk ? 6500 : 3200); aimNear(); hud(); if (G.over !== null) sound('cheer'); thinking = 0; if (mine()) { if (G.fetch) { walk(true); toast(G.msg + (G.fetch.pocket ? '. Walk to the pocket and take it out' : '. Go and find it'), 5000); } if (tab && !G.drank) { const d = tab; tab = null; setTimeout(() => mine() && !G.drank && drink(d), 900); } } if (mode === 'ai' && G.turn === 1 && G.over === null) think(); }
function aimNear() { const c = G.balls[0]; if (!c[2]) return; let best = null, bd = 9; const g = cur().group, t = g === null ? null : left(G.balls, g) ? g : 8;
  if (G.brk) { yaw = Math.atan2(-c[1], L / 2 - c[0]); return; }
  G.balls.forEach((b, i) => { if (!i || !b[2] || (t === 8 ? i !== 8 : t !== null && groupOf(i) !== t)) return; const d = Math.hypot(b[0] - c[0], b[1] - c[1]); if (d < bd) { bd = d; best = b; } }); if (best) yaw = Math.atan2(best[1] - c[1], best[0] - c[0]); }

// ---- drinks
const own = i => mode === 'hot' ? i === G.turn : i === meSeat;
function drink(kind, who = G.turn, free) {
  const p = G.pl[who]; if (!free) { if (kind === 'smoke' ? G.smoked : G.drank) return; }
  if (kind === 'beer') { p.bac += 0.32; p.dry = 0; G.drank = true; View.drink(); Bar.crew[who]?.act('drink'); sound('gulp'); toast(p.name + ' has a beer. ' + mood(p), 1800); }
  if (kind === 'shot') { p.bac += 0.6; p.dry = 0; G.drank = true; View.drink(); Bar.crew[who]?.act('drink'); sound('glass'); toast(p.name + ' downs a schnapps. ' + mood(p), 1800); }
  if (kind === 'smoke') { p.calm = 3; p.burn = 0; G.smoked = true; G.haze = clamp(G.haze + 0.26, 0, 1); View.puff(); sound('match'); toast(p.name + ' lights one. Steady hands, foggy room', 2000); }
  if (kind === 'treat') { const o = G.pl[1 - who]; if (p.coins < 2) return; p.coins -= 2; o.bac += 0.6; o.dry = 0; Bar.crew[1 - who]?.act('drink'); sound('glass'); toast(p.name + ' buys ' + o.name + ' a schnapps. Cheers!', 2200); G.msg = $('toast').textContent; }
  p.bac = Math.min(p.bac, 3); if (G.pl[1]) G.pl[1 - who].bac = Math.min(G.pl[1 - who].bac, 3);
  if (kind === 'treat' ? own(1 - who) && mode !== 'hot' : own(who)) Bar.sip(kind === 'treat' ? 'shot' : kind);
  tip.a = clamp(tip.a, -.7, .7); G.n++; G.rep = null; G.act = kind; send(G); hud(); save();
}

// a lit cigarette burns down while you line up a shot. Dawdle, and it reaches your lips.
const BURN = 30; let sizz = 0; function smoulder(dt) { const p = G && mine() && !duel && !mini && $('menu').hidden && !Bar.sipping && ready_() ? cur() : null, on = p && p.calm > 0; if (on) { p.burn = Math.min(1, (p.burn || 0) + dt / BURN); if (p.burn > .72) { sizz -= dt; if (sizz < 0) { sizz = .9 - (p.burn - .72) * 2.6; sound('sizzle', p.burn > .9 ? 3 : 1.5); } } if (p.burn >= 1) sting(); }
  const h = on && p.calm > 0 ? clamp((p.burn - .66) / .34, 0, 1) : 0; $('hot').style.opacity = h ? h * (still ? .8 : .72 + .28 * Math.sin(time * (6 + h * 10))) : 0; }
const ready_ = () => !G.fetch && !G.carry && (!walking || Bar.near(my).o.includes('table'));
function burnt(i, eyes) { const a = Bar.crew[i], c = View.cam; sound('sizzle', 4); sound('yelp'); stun[i] = time + 4; const at = eyes ? new THREE.Vector3(0, -.05, -.8).applyQuaternion(c.quaternion).add(c.position) : a ? new THREE.Vector3(a.x, a.floor + a.top - .25, a.z) : null; if (at) { Toss.boom(at, ['OUCH!', 'HOT! HOT!', 'YEOW!'][rnd() * 3 | 0], c, 1); Toss.burst(at, ['#ff5a24', '#ffb43a', '#8d8580'], 10); View.addPuff(at.x, at.y, at.z, 4); } if (a) { a.act('sad', 1); a.lv[0] -= 7; a.dizzy = .8; } }
function sting() { const p = cur(), i = G.turn; p.calm = 0; p.burn = 0; hold = pulling = false; power = 0; yaw += (rnd() < .5 ? -1 : 1) * (.05 + rnd() * .05); View.kick(.02); roll2 = (rnd() < .5 ? -1 : 1) * (still ? .02 : .16); ouch('hurt'); burnt(i, walking ? fp : !top); G.n++; G.rep = null; G.act = 'sting'; send(G); hud(); save(); }

// ---- the white ball has to be fetched by hand
function pickUp() { if (!G.fetch) return; const f = G.fetch; G.fetch = null; G.carry = true; G.n++; G.rep = null; G.act = 'pick'; G.msg = cur().name + (f.pocket ? ' takes the white out of the pocket' : ' picks up the white'); send(G); sound('ball', 1); toast(mine() ? 'Got it. Take it back to the table' : G.msg, 3500); hud(); save(); }
function putDown(x, z) { if (!G.carry) return; G.carry = false; if (!G.hand) G.hand = 2; G.balls[0] = spotNear(G.balls, x * .72, -z * .6, G.hand); G.n++; G.rep = null; G.act = 'put'; G.msg = cur().name + ' puts the white back'; send(G); sound('land', 1); if (mine()) { walk(false); toast((locked ? 'Hold the right mouse button to ' : '') + (G.hand === 3 ? (locked ? 'slide' : 'Slide') + ' the white along the line, then shoot' : locked ? 'move the white, then shoot' : 'Drag the white where you want it, then shoot'), 3500); } aimNear(); hud(); save(); }
function drinkHere(k) { // ordering at the bar
  if (G && G.over === null) { if (mine() && !(k === 'smoke' ? G.smoked : G.drank)) { drink(k); return; } if (k === 'smoke') { Bar.say(Bar.keeper, mine() ? 'One at a time.' : 'Wait for your turn, then light up.'); return; } tab = k; Bar.say(Bar.keeper, mine() ? 'Take your shot first. I will bring the next one over.' : 'Coming up. You get it on your turn.'); return; }
  if (k === 'smoke') { guest.calm = 3; View.puff(); sound('match'); toast('You light one', 1500); Bar.sip('smoke'); } else { guest.bac = Math.min(3, guest.bac + (k === 'beer' ? .32 : .6)); Bar.crew[0]?.act('drink'); sound(k === 'beer' ? 'gulp' : 'glass'); toast(mood(guest), 1500); Bar.sip(k); } }

// ---- taunts. Anyone can do it at any time, also while the other one is aiming.
const jeerSeat = () => mode === 'hot' && G && !sim && G.over === null ? 1 - G.turn : seatMe();
function taunt(k) { if (duel || time - jeerAt < 1.6 || !$('menu').hidden || !Bar.taunts.includes(k)) return; jeerAt = time; $('jeers').hidden = true; const line = rnd() * 9 | 0, s = G ? jeerSeat() : 0; Bar.taunt(s, k, line); sound(k);
  if (!sim && power < .04 && !(mode === 'hot') && (walking ? fp : mine())) camT = 2.3; // step outside yourself for a moment
  if (mode === 'net' && table) table.presence({ t: [k, line, Date.now() % 1e9] }).catch(() => {});
  if (mode === 'ai' && rnd() < .45) setTimeout(() => mode === 'ai' && G && !sim && aiTaunt(), 2700); }
function aiTaunt(k) { k ??= Bar.taunts[rnd() * Bar.taunts.length | 0]; Bar.taunt(1, k, rnd() * 9 | 0); sound(k); }

// ---- the ruckus: five balls behind, you may settle it with the cue instead
let duel = null, koT = 0, fid = 0, fseq = 0, heardF = -1; const ONE = ['wind', 'swing', 'parry', 'idle'];
const canBrawl = () => mine() && mode !== 'solo' && behind(G.turn) >= 5;
function ruckus() { if (!G || G.over !== null || G.fight) return; const all = canBrawl(); G.fight = all ? 1 : 2; G.n++; G.rep = null; G.act = 'ruckus'; G.msg = ''; send(G); brawl(); save(); } // 1: the winner takes the round, 2: just a fight
// A fight happens where you stand, through your own eyes. duel.me is you, duel.foe the animal in front of you.
const stout = p => p.bac > .95 ? 1 : 0, fpDuel = () => duel && !duel.flat;
function square(foe) { Toss.drop(); if (!walking) walk(true); fp = true; crouch = false; camT = 0; air = null; keys.shift = false; jolt = 0; const f = duel.f[1 - duel.me]; f.x = foe.x; f.z = foe.z; duel.f[duel.me].x = my.x; duel.f[duel.me].z = my.z; duel.foe = foe; koT = 0; heardF = -1; View.kick(.012); hud(); acts(true); toast('', 1); Bar.gang(1.4); }
function brawl() { if (!Bar.crew[0] || !Bar.crew[1]) return; thinking = 0; clearMarks(); const flat = mode === 'hot' || meSeat > 1, me = Math.min(meSeat, 1), f = i => ({ hp: (flat ? 3 : 5) + stout(G.pl[i]), win: G.pl[i].bac > 1.6 ? .2 : .3, sw: !flat && mode === 'ai' && i === me ? .2 : 0, remote: mode === 'net' && i !== meSeat }); duel = new Duel(f(0), f(1), flat); duel.me = me; koT = 0; fid = G.n; fseq = 0; heardF = -1; Bar.crew.forEach(a => a && a.act('', 0));
  if (flat) { walking = false; crouch = false; camT = 0; sound('bonk'); toast('', 1); hud(); } else square(Bar.crew[1 - me]); }
function scrap(g) { duel = new Duel({ hp: 4 + stout(meP_()), win: .3, sw: .2 }, { hp: 3 + (rnd() * 3 | 0), win: .28 }); duel.me = 0; duel.guest = g; fid = -1; const p = Bar.push({ x: g.s[0] + Math.sign(my.x - g.s[0]) * .3, z: g.s[1] + Math.sign(my.z - g.s[1]) * .3 }); g.a.x = p.x; g.a.z = p.z; square(g.a); }
const tellF = a => { if (mode === 'net' && table && duel && !duel.guest) { const m = duel.f[meSeat]; if (m) table.presence({ f: [fid, ++fseq, a, m.hp, m.pars, m.side, m.heavy ? 1 : 0, m.blks] }).catch(() => {}); } };
function hearF(f) { if (!duel || duel.guest || !Array.isArray(f) || f[0] !== fid || f[1] === heardF || meSeat > 1) return; heardF = f[1]; const i = 1 - meSeat, o = duel.f[i], m = duel.f[meSeat], hp = num(f[3], 0, 9), pars = num(f[4], 0, 99), blks = num(f[7], 0, 999), a = f[2]; if (['l', 'r', 't'].includes(f[5])) o.side = f[5]; o.heavy = !!f[6];
  if (pars > o.pars) { o.pars = pars; o.a = 'idle'; duel.go(meSeat, 'stun'); duel.ev.push({ k: 'clink', i }); } if (blks > o.blks) { o.blks = blks; if (m.a !== 'stun') { m.a = 'recover'; m.t = -.2; } duel.ev.push({ k: 'block', i }); } if (hp < o.hp) duel.hurt(i, hp); else if (o.a !== 'ko') { if (a === 'stun') duel.go(i, 'stun'); else if (a === 'idle') { if (o.a === 'parry') { o.a = 'idle'; o.t = 0; } } else if (ONE.includes(a) && o.a !== 'stun') duel.go(i, a); } }
function hit(i, k) { if (!duel || duel.f[i].remote) return; wake(); duel[k](i); }
const hands = () => mode === 'hot' ? [0, 1] : [Math.min(meSeat, 1)];
const face = () => { const f = duel.f[1 - duel.me]; return Math.atan2(f.x - my.x, f.z - my.z); };
let heardO; let jolt = 0, slow = 0, roll = 0; const ouch = k => { const e = $('ouch'); e.className = ''; void e.offsetWidth; e.className = k; };
function brawlTick(dt) { const F = fpDuel(), me = duel.me, op = 1 - me; if (slow > 0) { slow -= dt; if (mode !== 'net') dt *= .12; }
  if (F) { if (duel.guest && !walking) { duel = null; hud(); return; } const m = duel.f[me], o = duel.f[op]; m.x = my.x; m.z = my.z; const w = remote && remote.w;
    if (o.remote) { if (w) { const d = Math.hypot(w[0] - o.x, w[1] - o.z), q = Math.min(1, dt * 12); o.x += (w[0] - o.x) * q; o.z += (w[1] - o.z) * q; o.sp = Math.min(3, d * 10); } }
    else { duel.bot(op, dt, duel.guest ? .42 : .55); let [f, s] = duel.mv || [0, 0]; const far = duel.gap > 1.9, to = far ? Bar.route(o, my)[0] : my, a = Math.atan2(to.x - o.x, to.z - o.z), v = far ? 2.2 : 1.5; if (far) s = 0; const vx = Math.sin(a) * f - Math.cos(a) * s, vz = Math.cos(a) * f + Math.sin(a) * s; o.x += vx * v * dt; o.z += vz * v * dt; const p = { x: o.x, z: o.z }; if (!far) Bar.push(p); o.x = p.x; o.z = p.z; const d = duel.gap; if (d < .85) { o.x -= Math.sin(a) * (.85 - d); o.z -= Math.cos(a) * (.85 - d); } o.sp = Math.hypot(vx, vz) * v; }
    { const g = face() - ptr.x * .22 - hd; hd += Math.atan2(Math.sin(g), Math.cos(g)) * Math.min(1, dt * 11); } lookUp += (-.13 + ptr.y * .14 - lookUp) * Math.min(1, dt * 6); }
  else if (mode === 'ai') duel.bot(1, dt, .46);
  const shove = (i, n) => { if (!F) return; const a = face() + (i === me ? Math.PI : 0), p = i === me ? my : duel.f[i]; p.x += Math.sin(a) * n; p.z += Math.cos(a) * n; Bar.push(p); };
  for (const e of duel.step(dt)) { const f = duel.f[e.i], mine_ = F && e.i === me; if (!f.remote && !['miss', 'recover'].includes(e.k)) tellF(['hurt', 'ko', 'clink', 'block'].includes(e.k) ? 'none' : e.k === 'heavy' ? 'wind2' : e.k);
    if (e.k === 'swing') sound('whoosh');
    if (e.k === 'hurt' || e.k === 'ko') { const big = duel.f[1 - e.i].heavy || e.k === 'ko'; sound('bonk'); View.kick(big ? .02 : .013); slow = big ? .1 : .06; shove(e.i, big ? .4 : .22); if (mine_) { ouch('hurt'); roll = (duel.f[op].side === 'l' ? 1 : -1) * (still ? .04 : .2); jolt = 1; } else { const a = F ? duel.foe : Bar.crew[e.i]; if (a) { a.dizzy = .8; a.lv[0] -= 6; a.lv[1] += duel.f[1 - e.i].side === 'l' ? -7 : 7; View.addPuff(a.x, Pool.FLOOR + 1.1, a.z, 3); } } }
    if (e.k === 'clink') { sound('clink'); View.kick(.008); slow = .12; if (F) jolt = 1; if (mine_) ouch('parry'); }
    if (e.k === 'block') { sound('thud'); if (F) jolt = 1; shove(e.i, .1); }
    if (e.k === 'ko') { const a = F ? (e.i === me ? duel.foe : Bar.crew[me]) : Bar.crew[1 - e.i]; a?.act('cheer', 4); Bar.gang(3); } bars(); }
  if (duel.loser >= 0) { koT += dt; if (koT > (mode === 'net' && !duel.guest && duel.loser !== meSeat ? 7 : 2.6)) endFight(); } }
function endFight() { const l = duel.loser, w = 1 - l, g = duel.guest, was = duel; duel = null; roll = 0;
  if (g) { if (w === 0) { meP_().coins++; g.a.act('sad', 3); } g.a.dizzy = 3; $('lid').classList.remove('shut'); hud(); acts(true); save(); return; }
  const all = G.fight === 1; G.fight = 0; G.n++; G.rep = null; if (all) { walking = false; G.over = w; G.act = 'ko'; G.msg = G.pl[w].name + ' wins the ruckus and the round!'; } else { G.act = 'up'; G.msg = ''; G.pl[l].bac = Math.min(3, G.pl[l].bac + .35); if (was.flat) walking = false; } send(G); arrive(); save(); }
const heart = on => `<svg viewBox="0 0 24 22"><path d="M12 21C-6 9 4-3 12 5c8-8 18 4 0 16z" fill="${on ? '#e2483d' : '#0004'}"/></svg>`;
function bars() { if (!duel) return; const l = duel.flat && mode !== 'net' ? 0 : duel.me ?? 0; [l, 1 - l].forEach((s, k) => { $('fh' + k).innerHTML = Array.from({ length: duel.f[s].max }, (_, q) => heart(q < duel.f[s].hp)).join(''); }); $('pad0').hidden = !duel.flat || mode === 'net'; $('pad1').hidden = mode !== 'hot'; }
// swing the cue at any time while walking. Whoever it hits hits back.
// throwing: anything out of your coat, or whatever lies at your feet
const canToss = () => walking && !mini && !duel && !(G && G.carry) && $('menu').hidden && !Bar.sipping; let told = false, stun = [0, 0];
function grabToss() { if (!canToss() || Toss.held || air) return; wake(); Toss.grab(my); sound('step'); if (!told) { told = true; toast(mice ? 'Hold the left button and let go to throw. Right click swaps it' : 'Hold to throw harder', 3200); } hud(); }
function throwIt() { if (!Toss.held) return; if (!canToss()) { Toss.drop(); return; } const o = new THREE.Object3D(); o.position.set(my.x + Math.sin(hd) * .06, crouch ? Pool.FLOOR + .93 : Pool.FLOOR + 1.42, my.z + Math.cos(hd) * .06); o.rotation.order = 'YXZ'; o.rotation.set(lookUp, hd + Math.PI, 0); const a = Toss.release(o, my); if (!a) return; sound('whoosh'); Bar.crew[G ? seatMe() : 0]?.act('throw', .35); Toss.launch(a, 'me'); if (mode === 'net' && table) table.presence({ o: [Date.now() % 1e9, ...a] }).catch(() => {}); hud(); }
const hitters = () => { const l = [], eye_ = walking ? fp : mine() && !top && !sim, s = G ? seatMe() : 0; Bar.guests.forEach(g => { if (g.a.g.visible) l.push({ id: g.a.id, a: g.a, g, x: g.a.x, z: g.a.z, y0: Pool.FLOOR + .3, head: new THREE.Vector3(g.a.x, g.a.g.position.y + g.a.top - .3 + (g.s[2] - .3) * .8, g.a.z) }); }); { const k = Bar.keeper; l.push({ id: 'walt', a: k, x: k.x, z: k.z, y0: k.floor, head: new THREE.Vector3(k.x, k.floor + k.top - .3, k.z) }); }
  Bar.crew.forEach((a, i) => { if (!a || !G && i || i === s && mode !== 'hot') return; l.push({ id: 'c' + i, a, i, x: a.x, z: a.z, y0: a.floor, head: new THREE.Vector3(a.x, a.floor + a.top - .3, a.z) }); });
  const me = Bar.crew[s]; if (me && mode !== 'hot') { const c = View.cam.position; l.push(eye_ ? { id: 'me', a: me, i: s, eyes: true, x: c.x, z: c.z, y0: Pool.FLOOR, head: c.clone() } : { id: 'me', a: me, i: s, x: me.x, z: me.z, y0: me.floor, head: new THREE.Vector3(me.x, me.floor + me.top - .3, me.z) }); } return l; };
function struck(p, it, d, head, sp) { const a = p.a, ow = it.owner; if (p.i !== undefined) stun[p.i] = time + 4.5;
  if (p.eyes) { View.kick(.02); roll2 = (rnd() < .5 ? -1 : 1) * (still ? .03 : .22); ouch('hurt'); if (it.K.splat || it.kind === 'mug') { const e = $('goo'); e.className = ''; void e.offsetWidth; e.className = it.K.splat ? 'pie' : 'wet'; } }
  else { const f = Math.sin(a.rot) * d.x + Math.cos(a.rot) * d.z; a.lv[0] += f * Math.min(9, sp * 1.3); a.lv[1] += (rnd() - .5) * 9; a.dizzy = Math.max(a.dizzy || 0, 1.8); if (p.i === undefined || !Bar.crew[p.i].ready) a.act('sad', .8); if (it.K.splat) Toss.cream(a); }
  if (ow !== 'me' || p.id === 'me' || p.i !== undefined && mode !== 'ai') return; const g = p.g; anger[a.id] = (anger[a.id] || 0) + 1; if (g && anger[a.id] >= 3) { anger[a.id] = 0; setTimeout(() => { if (walking && !duel && !mini && $('menu').hidden) { Toss.drop(); scrap(g); } }, 900); return; } if (rnd() < .6) setTimeout(() => backAt(p), 900 + rnd() * 700); }
const anger = {}; function backAt(p) { if (duel || mini || !$('menu').hidden || p.g && !Bar.guests.includes(p.g)) return; const a = p.a; a.rot = Math.atan2(my.x - a.x, my.z - a.z); a.act('throw', .7); setTimeout(() => { if (duel || mini || !$('menu').hidden) return; const m = hitters().find(q => q.id === 'me'); if (!m) return; const f = new THREE.Vector3(a.x + Math.sin(a.rot) * .3, a.g.position.y + a.top + .02 + (p.g ? .25 : 0), a.z + Math.cos(a.rot) * .3); sound('whoosh'); Toss.launch(Toss.aimAt(f, m.head, .1), p.id); }, 370); }
let roll2 = 0, strewn = false;
let air = null; function swing(side) { Toss.drop(); if (!walking || mini || duel || air || G && G.carry || !$('menu').hidden) return; wake(); air = { a: 'wind', t: 0, side: side || 'r', now: 0 }; }
const ahead = () => { let best = null, bd = 1.5; const see = (a, g) => { const dx = a.x - my.x, dz = a.z - my.z, d = Math.hypot(dx, dz), o = Math.atan2(dx, dz) - hd; if (d < bd && Math.cos(o) > .72) { bd = d; best = { a, g }; } }; Bar.guests.forEach(g => see(g.a, g)); if (G) { const O = Bar.crew[1 - seatMe()]; if (O) see(O, null); } return best; };
function airTick(dt) { if (!air) return; air.t += dt; air.now += dt; if (air.a === 'wind' && air.t > .17) { air.a = 'swing'; air.t = 0; sound('whoosh'); } else if (air.a === 'swing' && air.t > .13 && !air.done) { air.done = 1; const h = ahead(); if (h) { const s = air.side; sound('bonk'); View.kick(.013); h.a.lv[0] -= 6; h.a.lv[1] += s === 'l' ? -7 : 7; h.a.dizzy = .8; View.addPuff(h.a.x, Pool.FLOOR + 1.1, h.a.z, 3);
      const first = () => { const f = duel && duel.f[1 - duel.me]; if (f && !f.remote) { duel.go(1 - duel.me, 'hurt'); } if (duel) duel.f[duel.me].side = s; };
      if (h.g) { scrap(h.g); first(); } else if (G.over === null && !sim && (mine() || mode === 'ai' && !G.fight)) { ruckus(); first(); } else { h.a.act('sad', 1.1); if (mode === 'net' && table) table.presence({ t: ['bonk', 0, Date.now() % 1e9] }).catch(() => {}); } } }
  else if (air && air.a === 'swing' && air.t > .3) { air.a = 'idle'; air.t = 0; } else if (air && air.a === 'idle' && air.t > .5) air = null; }

// ---- walking
function walk(on) { if (on === walking || mini) return; Toss.drop(); walking = on; if (on) crouch = false; if (on) { const a = Bar.crew[seatMe()]; if (a && G) { const p = Bar.push({ x: a.x, z: a.z }); my.x = p.x; my.z = p.z; } if (G && G.balls[0][2] && mine()) hd = Math.atan2(Math.cos(yaw), -Math.sin(yaw)); else hd = Math.atan2(-my.x, -my.z); lookUp = G ? -.42 : -.12; }
  else { const c = G && G.balls[0]; if (c && c[2] && mine()) yaw = Math.atan2(-c[1] * -1 - -my.z, c[0] - my.x), yaw = Math.atan2(c[1] + my.z, c[0] - my.x); idle = 0; } hud(); acts(true); }
// chalk a point: on a ball it sits at the height where two balls really touch, near a rail it snaps to the cushion's edge
function clearMarks() { spot = dotP = null; View.marks(null, null); }
function markAt(nx, ny) {
  if (!G || sim) return; const r = markAt.r ??= new THREE.Raycaster(); r.setFromCamera({ x: nx, y: ny }, View.cam); const o = r.ray.origin, d = r.ray.direction, X = o.x, Y = -o.z, Z = o.y, dx = d.x, dy = -d.z, dz = d.y; let t = 99, hit = null;
  G.balls.forEach((b, i) => { if (!i || !b[2]) return; const ex = X - b[0], ey = Y - b[1], ez = Z - R, q = ex * dx + ey * dy + ez * dz, c = ex * ex + ey * ey + ez * ez - R * R * 1.35, s = q * q - c; if (s < 0) return; const u = -q - Math.sqrt(s); if (u > 0 && u < t) { t = u; hit = [i, ex + dx * u, ey + dy * u]; } });
  if (hit) { const l = Math.hypot(hit[1], hit[2]) || 1, b = G.balls[hit[0]], n = { i: hit[0], x: b[0], y: b[1], nx: hit[1] / l, ny: hit[2] / l }; spot = spot && spot.i === n.i && spot.nx * n.nx + spot.ny * n.ny > .97 ? null : n; }
  else { const u = dz < 0 ? -Z / dz : -1, h = dz < 0 ? (.037 - Z) / dz : -1; let x = X + dx * u, y = Y + dy * u, z = 0; if (u < 0) return miss(); if (Math.abs(x) > L - .012 || Math.abs(y) > W - .012) { x = X + dx * h; y = Y + dy * h; z = .037; if (Math.abs(x) > L + .17 || Math.abs(y) > W + .17) return miss(); if (Math.abs(x) - L > Math.abs(y) - W) { x = Math.sign(x) * (L + .006); y = clamp(y, -W, W); } else { y = Math.sign(y) * (W + .006); x = clamp(x, -L, L); } }
    dotP = dotP && Math.hypot(dotP.x - x, dotP.y - y) < .025 ? null : { x, y, z }; }
  sound('step'); View.marks(spot, dotP); hud(); function miss() { toast('Point at a ball, the cloth or a rail', 1800); } }
const setLines = v => { lines = v; try { localStorage.setItem('lines', v ? 'on' : 'off'); } catch {} hud(); };
let dare = null, mini = null, miniT = 0; const meP_ = () => G && G.pl[seatMe()] || guest;
const canDare = () => !mini && !duel && (!G || G.over !== null || (mode !== 'net' && mine()));
function versus(a) { dare = null; if (mode === 'net') return; const id = a.id === 'walrus' ? other() : a.id; start('ai', [player('You', 'me', an[0], br[0]), player(CAST.find(c => c.id === id).name, 'ai', id, BRIDGES[rnd() * BRIDGES.length | 0].id)]); }
function play1(id, g) { Toss.drop(); dare = null; free(); const P = meP_(); mini = Pub.start(id, { me: G ? G.pl[seatMe()].an : an[0], foe: g, lf: P.lf || '', bac: P.bac, loose: P.bac > .25 && P.bac < .95, sound, toast, score: s => { if ($('mS').textContent !== s) $('mS').textContent = s; }, gauge: v => { $('mG').hidden = false; $('mG').firstChild.style.width = clamp(v, 0, 1) * 100 + '%'; }, lose: d => { const q = meP_(); q.lf = (q.lf || '') + d; guest.lf = q.lf; } }); $('mT').textContent = mini.title; $('mI').textContent = mini.info; $('mB').textContent = mini.go; $('mS').textContent = ''; $('mG').hidden = true; miniT = 0; crouch = false; toast('', 1); if (id === 'knife') { dj?.stop(); current = null; } hud(); }
function endMini(o) { const g = mini && mini.c.foe; Pub.stop(); mini = null; walking = true; hud(); acts(true); if (g && g.s) { const p = Bar.push({ x: g.s[0], z: g.s[1] + (g.s[1] < 0 ? .75 : -.9) }); my.x = p.x; my.z = p.z; hd = Math.atan2(g.s[0] - p.x, g.s[1] - p.z); lookUp = -.1; } if (tuneOn && !current && dj) spin(choice === 'mix' ? null : choice); if (!o) return; const P = meP_(); if (o.win) { P.coins += 2; sound('cheer'); if (g) g.a.act('sad', 2); } else if (g) g.a.act(['laugh', 'dance'][rnd() * 2 | 0], 2.4); toast(o.msg + (o.win ? '. Two coins for you' : ''), 4500); hud(); save(); }
let aKey = ''; function acts(force) { // buttons for whatever is within reach
  const l = []; if (walking && !duel) { const n = Bar.near(my), f = G && mine() && G.fetch; const F = f && (Math.abs(f.x) < L + .2 && Math.abs(f.y) < W + .2 ? Bar.standAt(f.x, -f.y) : { x: f.x, z: -f.y }); if (f && Math.hypot(F.x - my.x, F.z - my.z) < .75) l.push([f.pocket ? 'Take the white out' : 'Pick up the white', pickUp]);
    if (G && mine() && G.carry && n.o.includes('table')) l.push(['Put the white down', () => putDown(my.x, my.z)]); if (dare && (!canDare() || Math.hypot((dare.s ? dare.s[0] : dare.a.x) - my.x, (dare.s ? dare.s[1] : -2.5) - my.z) > 2.2)) dare = null; if (dare) { l.length = 0; if (mode !== 'net') l.push([G && G.over === null ? 'Pool (new game)' : 'Pool', () => versus(dare.a)]); for (const [id, t] of Pub.list) l.push([t, () => play1(id, dare)]); l.push(['Never mind', () => { dare = null; }]); }
    else { if (n.o.includes('bar')) l.push(['Order a beer', () => drinkHere('beer')], ['Order a schnapps', () => drinkHere('shot')], ['Smoke', () => drinkHere('smoke')], ['Talk to Walt', () => Bar.chat()], ...(canDare() ? [['Challenge Walt', () => { dare = { a: Bar.keeper }; }]] : []), ...((meP_().lf || '') ? [['Staple my fingers back on', () => { meP_().lf = guest.lf = ''; sound('stab'); Bar.say(Bar.keeper, 'There. Mostly the right order.'); hud(); }]] : [])); else if (n.guest) l.push(...(canDare() ? [['Challenge ' + n.guest.a.s.name, () => { dare = n.guest; }]] : []), ['Talk', () => Bar.chat(n.guest)]);
    if (n.o.includes('music')) l.push(['Choose the music', () => { $('box').hidden = !$('box').hidden; tunes(); }], ['Next song', nextSong]); else if (!$('box').hidden) $('box').hidden = true; }
    if (!G && n.o.includes('table') && mode !== 'net') l.push(['Play the regular', () => $('vsAI').onclick()]); if (canShootSoon()) l.push(['Take the shot from here', () => walk(false)]); else if (G && !mine()) l.push(['Sit out', () => walk(false)]); }
  const k = l.map(a => a[0]).join('|'); if (k === aKey && !force) return; aKey = k; acts.list = l; if (!walking) $('box').hidden = true; $('acts').replaceChildren(...l.map((a, i) => { const b = document.createElement('button'); b.textContent = a[0]; if (!i) b.className = 'first'; if (i) b.dataset.key = i + 1; else { b.dataset.act = 'e'; b.dataset.key = keyName(bind.e); } b.onclick = () => { a[1](); acts(true); }; return b; })); }
const canShootSoon = () => G && mine() && !G.fetch && !G.carry;

// ---- the regular
async function think() {
  const g0 = G, me = cur(), tok = thinking = rnd(); const ok = () => thinking === tok && !mini && G && mode === 'ai' && !sim && !G.fight; const wait = ms => new Promise(r => setTimeout(r, ms));
  await wait(1100); if (!ok()) return;
  if (behind(1) >= 5 && rnd() < .45) { const h = Bar.crew[0]; await Bar.order(1, h.x + (h.x > 0 ? -.7 : .7), h.z); if (!ok()) return; ruckus(); return; }
  if (G.fetch) { const f = G.fetch, p = Math.abs(f.x) < L + .2 && Math.abs(f.y) < W + .2 ? Bar.standAt(f.x, -f.y) : { x: f.x, z: -f.y }; await Bar.order(1, p.x, p.z); if (!ok()) return; await wait(350); pickUp(); await wait(500); if (!ok()) return; }
  if (G.carry) { const p = Bar.standAt(-1.2, my.z > 0 ? -.9 : .9); await Bar.order(1, p.x, p.z); if (!ok()) return; await wait(250); putDown(p.x, p.z); await wait(500); if (!ok()) return; }
  if (me.bac < 0.6 && rnd() < (me.dry > 2 ? .8 : .35) || rnd() < 0.05) { drink('beer'); await wait(1500); } if (!ok()) return;
  if (me.coins >= 2 && rnd() < 0.7) { drink('treat', 1); await wait(1500); } if (!ok()) return;
  if (me.bac > 1.1 && !me.calm) { drink('smoke'); await wait(1500); } if (!ok()) return;
  const tgt = i => me.group === null ? i !== 8 : left(G.balls, me.group) ? groupOf(i) === me.group : i === 8;
  const clear = (x1, y1, x2, y2, skip) => { const l = Math.hypot(x2 - x1, y2 - y1), dx = (x2 - x1) / l, dy = (y2 - y1) / l; return !G.balls.some((b, i) => { if (!i || !b[2] || i === skip) return false; const k = (b[0] - x1) * dx + (b[1] - y1) * dy; return k > 0 && k < l && Math.abs((b[0] - x1) * dy - (b[1] - y1) * dx) < 2 * R; }); };
  let cand = [];
  if (G.brk) cand = [{ dx: 1, dy: 0, v: 8.6, w: 0, c: [-L / 2, 0.0, 1] }];
  else { G.balls.forEach((b, i) => { if (!i || !b[2] || !tgt(i)) return; for (const h of pockets) { const hx = h.x ? h.x - Math.sign(h.x) * .045 : 0, hy = h.y - Math.sign(h.y) * (h.x ? .045 : .05), l = Math.hypot(hx - b[0], hy - b[1]), ux = (hx - b[0]) / l, uy = (hy - b[1]) / l; if (!h.x && Math.abs(uy) < .6) continue; const gx = b[0] - ux * 2 * R, gy = b[1] - uy * 2 * R; if (!clear(b[0], b[1], hx, hy, i)) continue;
      const spots = G.hand === 3 ? Array.from({ length: 12 }, (_, k) => [-L / 2, -.55 + k * .1, 1]).filter(p => fits(G.balls, p[0], p[1], 3)) : G.hand ? [0.2, 0.35].map(d => [gx - ux * d, gy - uy * d, 1]).filter(p => fits(G.balls, p[0], p[1], G.hand)) : [G.balls[0]];
      for (const c of spots) { const d = Math.hypot(gx - c[0], gy - c[1]), dx = (gx - c[0]) / d, dy = (gy - c[1]) / d, cos = dx * ux + dy * uy; if (cos < .25 || !clear(c[0], c[1], gx, gy, i)) continue; cand.push({ dx, dy, c, v: clamp((1.0 + .75 * (d + l)) / Math.max(cos, .4), .9, 5.5), w: (l + d * .6) / (cos * cos) }); } } });
    cand.sort((a, b) => a.w - b.w); cand = cand.slice(0, 7); }
  const c0 = G.balls[0]; if (!G.brk) for (let k = 0; k < 14; k++) { const t = rnd() * TAU; cand.push({ dx: Math.cos(t), dy: Math.sin(t), v: 1.5 + rnd() * 2, c: c0, w: 30 }); }
  let best = null, bs = -99;
  for (const c of cand) { if (c.w >= 30 && bs > 0) break;
    for (const b of G.brk ? [0] : [0, -.3, .35]) { const s = new Sim([c.c, ...G.balls.slice(1)], G.tb); s.strike(c.dx, c.dy, c.v, 0, b); s.run(20); const r = resolve({ ...G, balls: [c.c, ...G.balls.slice(1)] }, s); let sc = r.over === 1 ? 50 : r.over === 0 ? -50 : r.hand ? -10 : r.turn === 1 ? 10 : 0; sc -= c.w * .3 + rnd(); if (sc > bs) { bs = sc; best = { ...c, b }; } }
    await wait(0); if (!ok()) return; }
  G.balls[0] = best.c.slice(); const goal = Math.atan2(best.dy, best.dx), from = yaw; let dd = ((goal - from + Math.PI * 3) % TAU) - Math.PI;
  for (let i = 1; i <= 40; i++) { yaw = from + dd * (1 - (1 - i / 40) ** 3); await wait(22); if (!ok()) return; }
  for (let i = 0; i < 80 && !Bar.crew[1]?.ready; i++) { await wait(100); if (!ok()) return; } await wait(350); if (!ok()) return; // walk up to the ball first
  for (let i = 1; i <= 24; i++) { power = i / 24 * best.v / 9; await wait(20); if (!ok()) return; }
  const err = (rnd() + rnd() + rnd() - 1.5) * .011 + sway(me, time) * .8, a = goal + (G.brk ? err * .5 : err); shoot(Math.cos(a), Math.sin(a), best.v * (1 + (rnd() - .5) * .08), 0, best.b);
}

// ---- online. Everyone at a table keeps the newest state in their live presence, so a reload can catch up.
let room = null, table = null, code = '', queued = null, hosting = false, lastAim = 0;
const send = g => { if (mode === 'net' && table) table.presence({ g: JSON.parse(JSON.stringify(g)), a: null }).catch(() => {}); };
const nick = () => ($('nick').value.trim() || 'Player').slice(0, 14);
const num = (v, a, b) => typeof v === 'number' && isFinite(v) ? clamp(v, a, b) : a;
const bridgeId = a => BRIDGES.some(b => b.id === a) ? a : 'open', animalId = a => CAST.some(c => c.id === a) ? a : 'bear';
function clean(g) { // never trust what arrives
  try { if (!g || !Array.isArray(g.pl) || g.pl.length !== 2 || g.balls.length !== 16) return null; const bl = b => b.map(p => [num(p[0], -2, 2), num(p[1], -2, 2), p[2] ? 1 : 0]);
    return { n: num(g.n, 0, 1e6), turn: g.turn ? 1 : 0, brk: !!g.brk, hand: num(g.hand, 0, 3), tb: Pool.table(g.tb).id, rule: g.rule === 'line' ? 'line' : 'any', fight: g.fight === true ? 1 : Math.round(num(g.fight, 0, 2)), carry: !!g.carry, fetch: g.fetch ? { x: num(g.fetch.x, -5, 5), y: num(g.fetch.y, -4, 4), z: num(g.fetch.z, -1, 1), pocket: !!g.fetch.pocket } : null, drank: !!g.drank, smoked: !!g.smoked, haze: num(g.haze, 0, 1), over: g.over === 0 || g.over === 1 ? g.over : null, msg: String(g.msg || '').slice(0, 140), act: String(g.act || '').slice(0, 8), balls: bl(g.balls),
      pl: g.pl.map(p => ({ name: String(p.name).slice(0, 14), id: String(p.id).slice(0, 16), an: animalId(p.an), br: bridgeId(p.br), lf: [...new Set(String(p.lf || '').replace(/[^0-4]/g, ''))].join(''), group: p.group === 0 || p.group === 1 ? p.group : null, bac: num(p.bac, 0, 3), coins: num(p.coins, 0, 99), calm: num(p.calm, 0, 3), dry: num(p.dry, 0, 5), burn: num(p.burn, 0, 1) })),
      rep: g.rep && g.rep.pre.length === 16 ? { pre: bl(g.rep.pre), sh: [num(g.rep.sh[0], -1, 1), num(g.rep.sh[1], -1, 1), num(g.rep.sh[2], 0, 12), num(g.rep.sh[3], -1, 1), num(g.rep.sh[4], -1, 1), num(g.rep.sh[5], 0, .95)] } : null }; } catch { return null; } }
function adopt(g) { send(g); // keep a copy, so whoever reloads gets the newest state back
  if (sim) { if (!queued || g.n > queued.n) queued = g; return; }
  if (duel && !duel.guest && !g.fight) duel = null;
  const first = !G || G.pl[0].id !== g.pl[0].id, act = G && g.act, prev = G; const s = g.pl.findIndex(p => p.id === cid); meSeat = s < 0 ? 9 : s;
  if (first) { closeMenu(); walking = false; }
  if (g.rep && prev && g.n === prev.n + 1) { G = { ...prev }; play(g); return; }
  G = g; G.rep = null; if (g.fight) { if (!duel || duel.guest) brawl(); return; } if (g.act === 'up') { roll = 0; arrive(); return; } if (g.act === 'sting') { if (prev && !first) burnt(g.turn, false); hud(); return; } if ((g.act === 'pick' || g.act === 'put') && prev && !first) { sound('ball', 1); toast(g.msg, 2500); hud(); } else if (g.act && prev && !first && g.n > prev.n) { const D = Bar.crew[g.act === 'treat' ? 1 - g.turn : g.turn]; if (g.act !== 'smoke') D?.act('drink'); if (g.act === 'treat' && 1 - g.turn === meSeat) Bar.sip('shot'); if (g.act === 'smoke') View.puff(); else View.drink(); sound(g.act === 'beer' ? 'gulp' : g.act === 'smoke' ? 'match' : 'glass'); const w = cur(); toast(g.act === 'treat' ? g.msg : w.name + (g.act === 'smoke' ? ' lights one' : ' takes a drink') + '. ' + mood(w), 2200); hud(); } else arrive();
}
async function enter(c, host) {
  if (!room) { $('net').textContent = 'Connecting…'; room = window.claude?.use ? await Promise.race([claude.use('room'), new Promise(r => setTimeout(r, 40000, null))]) : null; }
  if (!room) { $('net').textContent = "No live connection. Reload and try again."; return; }
  try { if (table) await table.leave(); table = await room.join('pool-' + c.toLowerCase()); } catch { table = null; $('net').textContent = "Couldn't reach that table. Try again."; return; }
  code = c.toUpperCase(); hosting = host; mode = 'net'; G = null; store.set('table', JSON.stringify({ code, host })); 
  $('inside').hidden = false; $('code2').hidden = !host; $('code2').textContent = code; $('net').textContent = host ? 'Give your friend this code. The game starts when they join.' : 'Waiting for table ' + code + '…';
  setTimeout(() => { if (table && code === c.toUpperCase() && !G) $('net').textContent = host ? 'Still waiting. Your friend opens this same page, picks Play online and types ' + code + '.' : 'Nobody is at table ' + code + ' yet. Check the code, and ask your friend to keep the game open on their table.'; }, 12000);
  const t = table; await t.presence({ id: cid, nick: nick(), an: an[0], br: br[0], g: null }).catch(() => {});
  t.onPeers(({ peers, left: gone }) => { if (t !== table) return;
    const others = peers.filter(p => !p.sameTab && p.presence.id && p.presence.id !== cid);
    for (const p of others) { const g = clean(p.presence.g); if (!g) continue; if (G && !g.pl.some(q => q.id === G.pl[0].id) ) continue; const seat = g.pl.some(q => q.id === String(p.presence.id)); if (seat && (!G || g.n > (after ? after.n : G.n))) adopt(g); }
    if (hosting && !G && others.length) { const o = others[0].presence; setTimeout(() => { if (G || t !== table) return; meSeat = 0; walking = false; G = fresh([{ ...player(nick(), cid, an[0], br[0]), lf: guest.lf }, player(String(o.nick || 'Guest').slice(0, 14), String(o.id).slice(0, 16), animalId(o.an), bridgeId(o.br))]); closeMenu(); send(G); arrive(); }, 1200); }
    for (const p of others) { const t = p.presence.t, id = String(p.presence.id); if (!Array.isArray(t)) { heard[id] ??= 0; continue; } if (heard[id] === undefined) heard[id] = t[2]; else if (heard[id] !== t[2]) { heard[id] = t[2]; if (t[0] === 'bonk' && G && !duel) { const a = Bar.crew[meSeat]; if (a) Bar.bonk(a); sound('bonk'); View.kick(.03); toast(String(p.presence.nick || 'Someone').slice(0, 14) + ' whacked you!', 2200); continue; } const s = G ? G.pl.findIndex(q => q.id === id) : -1; if (s >= 0 && Bar.taunts.includes(t[0])) { Bar.taunt(s, t[0], num(t[1], 0, 9) | 0); sound(t[0]); } } }
    const same = G ? others.filter(p => p.presence.id === (G.pl[1 - Math.min(meSeat, 1)] || {}).id) : [], foe = same.filter(p => p.presence.w || p.presence.a).pop() || same.pop(); // a reload can leave an old copy of them for a moment
    if (duel && foe) hearF(foe.presence.f); if (foe) { const o = foe.presence.o; if (Array.isArray(o) && o[0] !== heardO) { const old = heardO === undefined; heardO = o[0]; if (!old && !duel && !mini && $('menu').hidden) { const i = 1 - Math.min(meSeat, 1), a = Bar.crew[i]; a?.act('throw', .35); sound('whoosh'); Toss.launch([Math.round(num(o[1], 0, Toss.NAMES.length - 1)), num(o[2], -5, 5), num(o[3], -1, 3), num(o[4], -4, 4), ...[5, 6, 7].map(k => num(o[k], -12, 12))], 'c' + i); } } else if (heardO === undefined) heardO = null; }
    if (G) { const o = foe, a = o && o.presence.a, w = o && o.presence.w; remote = o ? { w: Array.isArray(w) ? [num(w[0], -4.5, 4.5), num(w[1], -4, 4), num(w[2], -20, 20)] : null, a: Array.isArray(a) && G.turn !== meSeat ? { yaw: num(a[0], -20, 20), p: num(a[1], 0, 1), x: num(a[2], -2, 2), y: num(a[3], -2, 2), a: num(a[4], -1, 1), b: num(a[5], -1, 1), s: num(a[6], 0, .95) } : null } : null; }
    if (G && gone.some(p => G.pl.some((q, i) => i !== meSeat && q.id === p.presence.id)) && !others.some(p => G.pl.some(q => q.id === p.presence.id))) toast('Your friend left. The game waits for them', 5000);
  }, () => toast('Connection lost. Reload to rejoin', 0));
}

// ---- sound, all synthesised
let ac = null; const wake = () => { try { ac ??= new (window.AudioContext || webkitAudioContext)(); ac.resume(); } catch {} };
function blip(f, d, g, type = 'sine', f2 = f, when = 0) { const t = ac.currentTime + when, o = ac.createOscillator(), v = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f2, t + d); v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(1e-4, t + d); o.connect(v).connect(ac.destination); o.start(t); o.stop(t + d); }
function hiss(d, g, f, when = 0) { const n = ac.createBufferSource(), b = ac.createBuffer(1, Math.max(1, d * ac.sampleRate | 0), ac.sampleRate), c = b.getChannelData(0); for (let i = 0; i < c.length; i++) c[i] = (rnd() * 2 - 1) * (1 - i / c.length) ** 2; const q = ac.createBiquadFilter(), v = ac.createGain(); q.type = 'bandpass'; q.frequency.value = f; v.gain.value = g; n.buffer = b; n.connect(q).connect(v).connect(ac.destination); n.start(ac.currentTime + when); }
function sound(k, v = 1) { if (!ac || ac.state !== 'running') return; const g = clamp(v / 4, .02, 1);
  if (k === 'ball') { blip(2300 + rnd() * 300, .035, g * .4, 'triangle', 1700); hiss(.02, g * .7, 4200); } if (k === 'cue') { blip(620, .06, g * .3, 'triangle', 260); hiss(.03, g * .6, 1800); }
  if (k === 'rail') blip(150, .1, g * .4, 'sine', 80); if (k === 'pot') { blip(210, .16, .3, 'sine', 90); for (let i = 0; i < 4; i++) hiss(.05, .16, 700, .1 + i * .07); }
  if (k === 'whoosh') hiss(.16, .3, 1300); if (k === 'bonk') { blip(190, .16, .5, 'triangle', 60); hiss(.06, .7, 900); blip(900, .3, .06, 'sine', 700, .03); } if (k === 'stab') { blip(240, .05, .35, 'triangle', 90); hiss(.03, .5, 2600); } if (k === 'tick') blip(1200, .04, .16, 'square', 900); if (k === 'chop') { blip(160, .12, .6, 'triangle', 50); hiss(.08, .8, 1800); blip(700, .5, .16, 'sawtooth', 1300, .12); } if (k === 'smash') { for (let i = 0; i < 7; i++) blip(1800 + rnd() * 2600, .2 + rnd() * .2, .1, 'triangle', 1500 + rnd() * 1500, rnd() * .08); hiss(.2, .7, 4200); }
  if (k === 'clink') { blip(1750, .28, .22, 'square', 1700); blip(2630, .22, .14, 'triangle', 2600, .01); hiss(.04, .6, 5200); }
  if (k === 'sizzle') { hiss(.22, g * .5, 5600); hiss(.1, g * .3, 3000, .08); } if (k === 'yelp') { blip(420, .12, .24, 'sawtooth', 980); blip(980, .24, .2, 'sawtooth', 520, .12); }
  if (k === 'squeak') { blip(620, .11, .22, 'sawtooth', 1500); blip(1500, .16, .18, 'sawtooth', 700, .1); } if (k === 'slap') { hiss(.05, g * 1.6, 2200); blip(300, .07, g * .5, 'triangle', 120); } if (k === 'clang') { blip(1240, .5, g * .3, 'triangle', 1230); blip(1870, .4, g * .2, 'square', 1860); hiss(.02, g, 5200); }
  if (k === 'splat') { hiss(.16, .7, 500); blip(240, .2, .35, 'sine', 60); hiss(.07, .4, 1700, .08); }
  if (k === 'thud') { blip(150, .09, .4, 'triangle', 80); blip(520, .07, .2, 'square', 300); hiss(.04, .5, 1500); }
  if (k === 'land') blip(120, .09, g * .6, 'sine', 60); if (k === 'floor') { blip(95, .13, g * .8, 'triangle', 48); hiss(.05, g * .5, 900); } if (k === 'step') hiss(.05, .05, 420); if (k === 'talk') for (let i = 0; i < 9; i++) blip((v === 1 ? 130 : 210 + v * 70) * (1 + rnd() * .5), .06, .09, 'square', (v === 1 ? 110 : 260) * (1 + rnd() * .4), i * .085 + rnd() * .03);
  if (k === 'laugh') for (let i = 0; i < 7; i++) blip(420 - i * 18 + rnd() * 30, .09, .1, 'square', 300 - i * 14, i * .13); if (k === 'clap') for (let i = 0; i < 4; i++) hiss(.05, .5, 1500, i * .46); if (k === 'chicken') for (let i = 0; i < 4; i++) blip(520 + (i === 3 ? 260 : 0), i === 3 ? .22 : .07, .1, 'sawtooth', i === 3 ? 480 : 380, i * .2); if (k === 'wiggle') for (let i = 0; i < 6; i++) blip(i % 2 ? 300 : 230, .1, .09, 'square', i % 2 ? 230 : 300, i * .14); if (k === 'yawn') blip(330, 1.1, .12, 'sawtooth', 120); if (k === 'dance') [262, 330, 392, 330, 440, 392, 523].forEach((f, i) => blip(f, .12, .08, 'square', f, i * .16));
  if (k === 'gulp1') { blip(150, .09, .22, 'sine', 270); hiss(.03, .06, 500); }
  if (k === 'gulp') for (let i = 0; i < 3; i++) blip(170, .13, .25, 'sine', 330, i * .24); if (k === 'glass') { blip(2100, .5, .12, 'sine', 2080); blip(3170, .4, .08, 'sine', 3150, .02); } if (k === 'match') hiss(.5, .3, 3200); if (k === 'cheer') [523, 659, 784, 1047].forEach((f, i) => blip(f, .35, .12, 'triangle', f, i * .11)); }

window.PoolSound = sound;
// ---- the jukebox
let dj = null, tuneOn = true, choice = 'mix', vol = .55, current = null, bag = [], loading = false; try { tuneOn = localStorage.getItem('music') !== 'off'; choice = localStorage.getItem('genre') || 'mix'; vol = +(localStorage.getItem('vol') ?? .55); } catch {} if (!Juke.SONGS.some(s => s.id === choice)) choice = 'mix'; let sings = true; try { sings = localStorage.getItem('singer') !== 'off'; } catch {}
const keep = () => { try { localStorage.setItem('music', tuneOn ? 'on' : 'off'); localStorage.setItem('genre', choice); localStorage.setItem('vol', vol); } catch {} };
async function spin(id) { if (!ac || loading) return; dj ??= new Juke.Player(ac, ac.destination); dj.singer = sings; let s = Juke.SONGS.find(s => s.id === id); if (!s) { if (!bag.length) bag = Juke.SONGS.filter(s => s !== current).sort(() => rnd() - .5); s = bag.pop(); } current = s; loading = true; tunes(); try { await dj.start(s); if (!tuneOn) dj.stop(); else if ($('menu').hidden) toast('On the jukebox: ' + s.name, 2600); } catch { current = null; tuneOn = false; toast("The music didn't load", 2500); } loading = false; tunes(); }
function setMusic(on, id) { wake(); tuneOn = on; if (id) choice = id; keep(); if (!on) { dj?.stop(); current = null; } else spin(choice === 'mix' ? null : choice); tunes(); acts(true); }
const nextSong = () => { choice = 'mix'; setMusic(true); };
function tunes() { $('singB').textContent = sings ? 'Singer on' : 'Singer off'; $('singB').setAttribute('aria-pressed', sings); document.querySelectorAll('#tunes button').forEach(b => b.setAttribute('aria-pressed', tuneOn ? b.dataset.k === choice : b.dataset.k === 'off')); $('now').textContent = tuneOn && current ? current.genre + ': ' + current.name : 'Music is off'; }
setInterval(() => { if (!dj || !dj.song || ac.state !== 'running') return; if (dj.next < ac.currentTime - .5) dj.next = ac.currentTime + .1; if (choice === 'mix' && dj.bar >= dj.song.order.length && !loading) { spin(null); return; } dj.schedule(ac.currentTime + .4); const near = walking ? clamp(1.25 - Math.hypot(my.x + 4.25, my.z + 2.2) * .07, .7, 1.2) : 1; dj.out.gain.setTargetAtTime(1.25 * Math.pow(vol, 1.6) * near + .0001, ac.currentTime, .1); }, 90);
addEventListener('visibilitychange', () => { if (ac) document.hidden ? ac.suspend() : ac.resume(); });
$('tunes').replaceChildren(...[['mix', 'Mix it up'], ...Juke.SONGS.map(s => [s.id, s.genre]), ['off', 'No music'], ['x', 'Close']].map(([k, n], i) => { const b = document.createElement('button'); b.dataset.k = k; b.dataset.key = k === 'x' ? 'Esc' : k === 'off' ? 'P' : i; b.textContent = n; b.onclick = () => k === 'x' ? $('box').hidden = true : k === 'off' ? setMusic(false) : setMusic(true, k); return b; }));
$('singB').onclick = () => { sings = !sings; if (dj) dj.singer = sings; try { localStorage.setItem('singer', sings ? 'on' : 'off'); } catch {} tunes(); }; $('vol').value = vol * 100; $('vol').oninput = e => { vol = e.target.value / 100; keep(); };
for (const x of ['pointerup', 'keyup']) addEventListener(x, function go() { if (!ac) return; removeEventListener(x, go); if (tuneOn && !current && !loading) spin(choice === 'mix' ? null : choice); });

// ---- interface
let tt = 0; const say = s => s.replace(/\bYou parries/g, 'You parry').replace(/\bYou is out/g, 'You are out').replace(/\bYou (start|put|fetch)(?:es|s)\b/g, 'You $1').replace(/\bYou has\b/g, 'You have').replace(/\bYou's turn/g, 'Your turn').replace(/\bYou (break|down|light|buy|place|win|take)s\b/g, 'You $1').replace(/buys You\b/, 'buys you');
function toast(s, ms = 2500) { s = say(s); $('toast').textContent = s; clearTimeout(tt); if (ms && s) tt = setTimeout(() => $('toast').textContent = '', ms); }
const plates = [...document.querySelectorAll('.plate')], HEX = ['', '#f6bd2f', '#2f62c4', '#e2392f', '#7a3fa0', '#f07a26', '#20854f', '#9c2430', '#1d1a22'];
let shownTable = ''; const dress = id => { if (id !== shownTable) { shownTable = id; View.table(Pool.table(id)); } };
function hud() { if (G) dress(G.tb); const H = $('hud').classList; H.toggle('walk', walking); H.toggle('nog', !G); H.toggle('low', crouch); H.toggle('brawl', !!duel); H.toggle('fists', !!duel && !duel.flat); H.toggle('mini', !!mini); $('fightB').hidden = !(G && !walking && canBrawl()); bars(); $('linesB').textContent = lines ? 'Lines on' : 'Lines off'; $('linesB').setAttribute('aria-pressed', lines); $('crouch').textContent = $('crouchA').textContent = crouch ? 'Stand up' : 'Crouch'; $('wipeB').hidden = !(spot || dotP); $('tossB').textContent = Toss.held ? 'Hold to throw' : 'Grab something'; $('viewB').textContent = fp ? 'See me' : 'My eyes'; if (!G) return; const m = mine(); plates.forEach((e, i) => { const p = G.pl[i]; e.style.visibility = p ? '' : 'hidden'; if (!p) return; e.classList.toggle('on', G.turn === i && G.over === null); e.children[0].textContent = p.name;
    const d = []; if (p.group !== null) { for (let k = 1; k < 8; k++) { const n = p.group ? k + 8 : k; if (G.balls[n][2]) d.push(p.group ? `linear-gradient(#fff6e2 26%,${HEX[k]} 26% 74%,#fff6e2 74%)` : HEX[k]); } if (!d.length) d.push('#1d1a22'); }
    e.children[1].innerHTML = d.map(c => `<i style="background:${c}"></i>`).join(''); e.children[2].children[1].style.width = p.bac / 3 * 100 + '%'; e.children[3].textContent = mood(p); });
  $('beer').disabled = $('shot').disabled = !m || G.drank; $('smoke').disabled = !m || G.smoked; $('treat').disabled = !m || cur().coins < 2; $('treat').hidden = mode === 'solo';
  $('coins').textContent = (G.pl[mode === 'hot' ? G.turn : Math.min(meSeat, 1)] || G.pl[0]).coins; $('power').style.opacity = $('spin').style.opacity = $('elev').style.opacity = canShoot() ? 1 : .35; if (G.over !== null) { $('viewB').textContent = 'Again'; } else $('viewB').textContent = walking ? (fp ? 'See me' : 'My eyes') : top ? 'Cue' : 'Top'; }
const openMenu = () => { $('menu').hidden = false; $('hud').hidden = true; free(); letGo(); $('home').hidden = false; $('lobby').hidden = $('ctrl').hidden = true; waiting = null; $('resume').hidden = !G; picking = 0; who(); mi = -1; pickLine(G ? 3 : 0); }, closeMenu = () => { $('menu').hidden = true; $('hud').hidden = false; };
function start(m, pl) { if (table) { table.leave().catch(() => {}); table = null; } store.set('table', ''); mode = m; meSeat = 0; sim = after = queued = null; walking = false; tab = null; clearMarks(); pl[0].bac = guest.bac; pl[0].coins = guest.coins; pl[0].lf = guest.lf; guest.bac = 0; guest.coins = 0; G = fresh(pl); closeMenu(); arrive(); save(); }
const save = () => window.claude?.hot?.snapshot(() => mode && mode !== 'net' && G ? { mode, G: after || G } : {});
const other = () => { const f = CAST.filter(c => c.id !== an[0]); return f[rnd() * f.length | 0].id; };
$('vsAI').onclick = () => { const o = other(); start('ai', [player('You', 'me', an[0], br[0]), player(CAST.find(c => c.id === o).name, 'ai', o, BRIDGES[rnd() * BRIDGES.length | 0].id)]); };
$('vsHot').onclick = () => { if (!picking) { picking = 1; if (an[1] === an[0]) an[1] = other(); who(); return; } picking = 0; who(); start('hot', [player('Player 1', 'p1', an[0], br[0]), player('Player 2', 'p2', an[1], br[1])]); };
$('solo').onclick = () => start('solo', [player('You', 'me', an[0], br[0])]);
function who(d = 0) { const i = CAST.findIndex(c => c.id === an[picking]); an[picking] = CAST[(i + d + CAST.length) % CAST.length].id; try { localStorage.setItem('animal' + picking, an[picking]); } catch {} $('who').textContent = CAST.find(c => c.id === an[picking]).name; style(); board(); $('whoL').textContent = picking ? 'And who\'s the other outlaw?' : 'Who\'s ridin\' into town?'; $('vsHot').textContent = picking ? 'Start the game' : 'Two players, one screen'; for (const k of ['vsAI', 'online', 'solo', 'roam']) $(k).hidden = !!picking; if (d) { Bar.crew[0]?.act('wave', 1.4); sound('talk', 2); } }
function style(d = 0) { const i = BRIDGES.findIndex(b => b.id === br[picking]); br[picking] = BRIDGES[(i + d + BRIDGES.length) % BRIDGES.length].id; try { localStorage.setItem('bridge' + picking, br[picking]); } catch {} $('style').textContent = BRIDGES.find(b => b.id === br[picking]).name; }
function board(d = 0) { const l = ['mix', ...Pool.TABLES.map(t => t.id)]; tbl = l[(Math.max(0, l.indexOf(tbl)) + d + l.length) % l.length]; try { localStorage.setItem('table', tbl); } catch {} const t = tbl === 'mix' ? { name: 'Random table', note: 'Luck of the draw' } : Pool.table(tbl); $('tab').textContent = t.name; $('tabN').textContent = t.note; if ($('menu').hidden === false) dress(tbl === 'mix' ? 'house' : tbl); }
$('prevT').onclick = () => board(-1); $('nextT').onclick = () => board(1);
$('prevB').onclick = () => style(-1); $('nextB').onclick = () => style(1);
$('prevA').onclick = () => who(-1); $('nextA').onclick = () => who(1);
const goRoam = () => { if (G && mode !== 'net') { const p = G.pl[0]; Object.assign(guest, { bac: p.bac, coins: p.coins, lf: p.lf || '' }); } G = null; sim = after = null; if (mode !== 'net') mode = null; my.x = 1.7; my.z = 2.35; closeMenu(); walking = false; walk(true); hd = Math.PI + .5; toast(mode === 'net' ? 'Table ' + code + '. Your friend can join any time' : 'Look around. The beer is at the bar', 5000); };
$('roam').onclick = () => { if (table) { table.leave().catch(() => {}); table = null; store.set('table', ''); } mode = null; goRoam(); }; $('inside').onclick = goRoam;
$('online').onclick = () => { $('home').hidden = true; $('lobby').hidden = false; }; $('back').onclick = openMenu; $('menuB').onclick = openMenu; $('resume').onclick = closeMenu;
$('host').onclick = () => { let c = ''; for (let i = 0; i < 4; i++) c += 'ABCDEFGHJKMNPQRSTUVWXYZ'[rnd() * 23 | 0]; enter(c, true); };
$('join').onclick = () => { const c = $('code').value.trim(); if (/^[a-z]{4}$/i.test(c)) enter(c, false); else $('net').textContent = 'A table code is four letters.'; };
try { $('nick').value = localStorage.getItem('nick') || ''; } catch {} $('nick').onchange = () => { try { localStorage.setItem('nick', $('nick').value); } catch {} };
$('viewB').onclick = () => { if (G && G.over !== null && !sim) { const g = fresh(G.pl.map(p => ({ ...player(p.name, p.id, p.an, p.br), lf: p.lf, bac: p.bac * .5 })), G.pl[1] ? 1 - G.over : 0, G.n + 1); if (mode === 'net' && meSeat > 1) return; walking = false; G = g; send(G); arrive(); save(); } else if (walking) { fp = !fp; hud(); } else { top = !top; hud(); } };
for (const p of [0, 1]) { const at = () => mode === 'hot' ? p : Math.min(meSeat, 1), S = $('sw' + p); S.onpointerdown = e => { S.setPointerCapture(e.pointerId); hit(at(), 'press'); }; S.onpointerup = S.onpointercancel = () => hit(at(), 'release'); $('pa' + p).onpointerdown = () => hit(at(), 'parry'); }
const mDown = () => { wake(); mini?.down?.(Math.min(.05, (performance.now() - tickAt) / 1000)); }, mUp = () => mini?.up?.();
{ const b = $('mB'); b.onpointerdown = e => { b.setPointerCapture(e.pointerId); mDown(); }; b.onpointerup = b.onpointercancel = () => mUp(); $('mX').onclick = () => endMini(); }
$('fightB').onclick = () => { walk(true); const o = Bar.crew[1 - seatMe()]; if (o) hd = Math.atan2(o.x - my.x, o.z - my.z);  };
$('tauntB').onclick = () => { $('jeers').hidden = !$('jeers').hidden; $('box').hidden = true; }; $('jeers').replaceChildren(...Bar.taunts.map((k, i) => { const b = document.createElement('button'); b.textContent = { dance: 'Dance', laugh: 'Laugh', clap: 'Slow clap', chicken: 'Chicken', wiggle: 'Wiggle', yawn: 'Yawn' }[k]; b.dataset.key = Bar.taunts.indexOf(k) + 1; b.onclick = () => taunt(k); return b; }));
$('walkB').onclick = () => walk(true); $('crouch').onclick = $('crouchA').onclick = () => { crouch = !crouch; if (crouch) top = false; hud(); }; $('linesB').onclick = () => setLines(!lines); $('markB').onclick = () => markAt(0, 0); $('wipeB').onclick = () => { clearMarks(); hud(); };
for (const k of ['beer', 'shot', 'smoke', 'treat']) $(k).onclick = () => { if (mine()) drink(k); };
addEventListener('pointerdown', wake, true); addEventListener('keydown', wake, true);

const drawLift = () => { $('ek').style.transform = `translateY(${-lift * ($('elev').clientHeight - 40)}px)`; $('ek').textContent = Math.round(lift * 60) + '°'; };
{ const s = $('elev'), put = e => { const r = s.getBoundingClientRect(); lift = clamp((r.bottom - 20 - e.clientY) / (r.height - 40), 0, 1); if (lift < .06) lift = 0; drawLift(); }; s.onpointerdown = e => { if (!canShoot()) return; s.setPointerCapture(e.pointerId); put(e); s.onpointermove = put; }; s.onpointerup = s.onpointercancel = () => s.onpointermove = null; }
{ const s = $('joy'), k = $('jk'), put = e => { const r = s.getBoundingClientRect(); let x = (e.clientX - r.left) / r.width * 2 - 1, y = (e.clientY - r.top) / r.height * 2 - 1; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } joy.x = x; joy.y = -y; k.style.transform = `translate(${x * 34}px,${y * 34}px)`; }; s.onpointerdown = e => { s.setPointerCapture(e.pointerId); put(e); s.onpointermove = put; }; s.onpointerup = s.onpointercancel = s.onlostpointercapture = () => { s.onpointermove = null; joy.x = joy.y = 0; k.style.transform = ''; }; }
const drawTip = () => { $('dot').style.transform = `translate(${tip.a * 50}px,${-tip.b * 50}px)`; };
{ const s = $('spin'), put = e => { const r = s.getBoundingClientRect(); let a = (e.clientX - r.left) / r.width * 2 - 1, b = 1 - (e.clientY - r.top) / r.height * 2; const l = Math.hypot(a, b), m = .68; if (l > m) { a *= m / l; b *= m / l; } if (l < .08) a = b = 0; tip = { a, b }; drawTip(); };
  s.onpointerdown = e => { if (!canShoot()) return; s.setPointerCapture(e.pointerId); put(e); s.onpointermove = put; }; s.onpointerup = s.onpointercancel = () => s.onpointermove = null;
  s.onkeydown = e => { const d = { ArrowLeft: [-.1, 0], ArrowRight: [.1, 0], ArrowUp: [0, .1], ArrowDown: [0, -.1] }[e.key]; if (d) { tip.a = clamp(tip.a + d[0], -.48, .48); tip.b = clamp(tip.b + d[1], -.48, .48); drawTip(); e.preventDefault(); e.stopPropagation(); } }; }
function fire() { const p = power; power = 0; if (p < .04 || !canShoot()) return; const me = cur(), a = yaw + sway(me, time), k = spinMax(me) / .68; shoot(Math.cos(a), Math.sin(a), .25 + (powMax(me) - .25) * Math.pow(p, 1.7), tip.a * k, tip.b * k, Math.sin(lift * Math.PI / 3)); }
{ const s = $('power'); let y0 = 0, h = 1; s.onpointerdown = e => { if (!canShoot()) return; s.setPointerCapture(e.pointerId); y0 = e.clientY; h = s.clientHeight - 62; s.onpointermove = e => power = clamp((e.clientY - y0) / h, 0, 1); }; s.onpointerup = () => { if (s.onpointermove) { s.onpointermove = null; fire(); } }; s.onpointercancel = () => { s.onpointermove = null; power = 0; }; }

// table: drag to aim, tap to aim at a point, drag the white when you may place it
{ const c = View.canvas, ps = new Map(), ray = new THREE.Raycaster(), pl = new THREE.Plane(new THREE.Vector3(0, 1, 0), -R), hit = new THREE.Vector3(); let moved = 0, pinch = 0;
  const at = e => { ray.setFromCamera({ x: e.clientX / innerWidth * 2 - 1, y: 1 - e.clientY / innerHeight * 2 }, View.cam); return ray.ray.intersectPlane(pl, hit) ? [hit.x, -hit.z] : null; };
  c.onpointerdown = e => { if (locked) return; c.setPointerCapture(e.pointerId); if (fpDuel() || e.button === 2) return; if (mini) { mini.move?.(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2, innerWidth / innerHeight); mDown(); return; } ps.set(e.pointerId, e); moved = 0; pinch = 0; const p = canShoot() && G.hand && at(e); dragCue = !!p && Math.hypot(p[0] - G.balls[0][0], p[1] - G.balls[0][1]) < .075; };
  c.onpointermove = e => { if (mini) { mini.move?.(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2, innerWidth / innerHeight); return; } const o = ps.get(e.pointerId); if (!o) return; const dx = e.clientX - o.clientX, dy = e.clientY - o.clientY; ps.set(e.pointerId, e); moved += Math.abs(dx) + Math.abs(dy);
    if (ps.size === 2) { const [a, b] = [...ps.values()], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); if (pinch) zoom = clamp(zoom * pinch / d, .55, 2.2); pinch = d; return; }
    if (dragCue) { const p = at(e); if (p && G) { let [x, y] = p; x = G.hand === 3 ? -L / 2 : clamp(x, -L + R + .003, G.hand === 1 ? -L / 2 : L - R - .003); y = clamp(y, -W + R + .003, W - R - .003); if (fits(G.balls, x, y, G.hand)) G.balls[0] = [+x.toFixed(5), +y.toFixed(5), 1]; } return; }
    if (moved < 5 || fpDuel() || locked) return; if (walking) { if (e.pointerType === 'mouse') return; hd -= dx * .0052 * sens.look * (eyeOn ? .5 : 1); lookUp = clamp(lookUp - dy * .004 * sens.look * (sens.flip ? -1 : 1) * (eyeOn ? .5 : 1), -1.35, .9); return; } if (mine() || !G) yaw -= dx * .0042 * sens.aim * (keys.shift ? .1 : crouch ? .16 : lift > .2 ? .4 : 1) * (1 - .6 * clamp(moved < 60 ? 1 - moved / 60 : 0, 0, 1)); else viewYaw -= dx * .004; if (!top) pitch = clamp(pitch + dy * .004, .13, 1.35); };
  c.onpointerup = c.onpointercancel = e => { ps.delete(e.pointerId); if (mini) { mUp(); return; } if (fpDuel() || locked && !walking) return; if (walking) { const mouse = e.pointerType === 'mouse'; if (Toss.held && mouse) return; if (mouse && !locked && !lockNo) return; if (locked) moved = 0; if (moved < 5 && e.type === 'pointerup' && e.button !== 2) { const p = ahead(); if (p && (locked || Math.abs(e.clientX / innerWidth - .5) < .22) && lookUp > -.55 || !G) { swing(!locked && e.clientX < innerWidth * .42 ? 'l' : 'r'); return; } } if (moved < 5 && e.type === 'pointerup' && e.button !== 2) locked ? markAt(0, 0) : markAt(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); if (e.type === 'pointerup') tapped = moved < 5; return; } tapped = moved < 5 && !dragCue; if (moved < 5 && !dragCue && canShoot()) { const p = at(e), b = G.balls[0]; if (p && Math.hypot(p[0] - b[0], p[1] - b[1]) > .06) yaw = Math.atan2(p[1] - b[1], p[0] - b[0]); } dragCue = false; };
  c.onwheel = e => { zoom = clamp(zoom * (1 + e.deltaY * .001), .55, 2.2); e.preventDefault(); }; }
// your own keys and mouse speed. The game thinks in its standard keys; tr() turns the key you pressed into the one it stands for.
const ACTS = [['Moving', ['w', 'Walk forward, raise the cue'], ['s', 'Walk back, lower the cue'], ['a', 'Walk left'], ['d', 'Walk right'], ['shift', 'Run, guard, aim finely'], ['c', 'Crouch'], ['f', 'Stand up, back to the table'], ['v', 'Change the view']],
  ['Playing pool', [' ', 'Shoot, strike'], ['arrowleft', 'Aim left, strike from the left'], ['arrowright', 'Aim right, strike from the right'], ['arrowup', 'Strike from above'], ['i', 'Spin: top'], ['k', 'Spin: bottom'], ['j', 'Spin: left'], ['l', 'Spin: right'], ['u', 'Centre the spin'], ['o', 'Aiming lines'], ['q', 'Mark a point'], ['x', 'Wipe the marks']],
  ['In the pub', ['e', 'Use what is near you'], ['z', 'Grab and throw'], ['r', 'Swing the cue'], ['y', 'Start the ruckus'], ['t', 'Taunt'], ['b', 'Beer'], ['n', 'Schnapps'], ['g', 'Smoke'], ['h', 'Buy them one'], ['m', 'Menu']]];
const STD = ACTS.flatMap(g => g.slice(1).map(a => a[0])), bind = {}, inv = {}, sens = { look: 1, aim: 1, flip: false };
const keep2 = () => { try { localStorage.setItem('binds', JSON.stringify(Object.fromEntries(STD.filter(k => bind[k] !== k).map(k => [k, bind[k]])))); localStorage.setItem('sens', JSON.stringify(sens)); } catch {} };
const index = () => { for (const k in inv) delete inv[k]; for (const k of STD) inv[bind[k]] = k; };
for (const k of STD) bind[k] = k; try { const b = JSON.parse(localStorage.getItem('binds') || '{}'), c = { ...bind }; for (const k of STD) if (typeof b[k] === 'string' && b[k]) c[k] = b[k]; if (new Set(Object.values(c)).size === STD.length) Object.assign(bind, c); const q = JSON.parse(localStorage.getItem('sens') || '{}'); for (const k of ['look', 'aim']) if (q[k] >= .2 && q[k] <= 3) sens[k] = q[k]; sens.flip = !!q.flip; } catch {} index();
const raw = e => (e.key || '').toLowerCase(), tr = e => { const k = raw(e); return inv[k] ?? (STD.includes(k) ? '' : k); };
const keyName = k => ({ ' ': 'Space', arrowleft: '←', arrowright: '→', arrowup: '↑', arrowdown: '↓', shift: 'Shift', backspace: '⌫', delete: 'Del', capslock: 'Caps', pageup: 'PgUp', pagedown: 'PgDn', home: 'Home', end: 'End', insert: 'Ins', mouse3: 'Wheel click', mouse4: 'Mouse 4', mouse5: 'Mouse 5' })[k] || k.toUpperCase();
// the wheel click and the two side buttons of a mouse count as keys
for (const [ev, out] of [['mousedown', 'keydown'], ['mouseup', 'keyup']]) addEventListener(ev, e => { const n = { 1: 3, 3: 4, 4: 5 }[e.button]; if (!n) return; e.preventDefault(); document.body.dispatchEvent(new KeyboardEvent(out, { key: 'mouse' + n, code: 'Mouse' + n, bubbles: true, cancelable: true })); }, true);
const codes = {}, letGo = () => { for (const k in keys) keys[k] = false; for (const c in codes) delete codes[c]; joy.x = joy.y = 0; $('jk').style.transform = ''; $('joy').onpointermove = null; };
let upKey = ''; addEventListener('keyup', e => { upKey = codes[e.code] ?? tr(e); if (codes[e.code]) keys[codes[e.code]] = false; delete codes[e.code]; if (/Meta|Control|Alt|OS/.test(e.key)) letGo(); }, true); // some systems swallow the release of a key pressed together with these
document.addEventListener('visibilitychange', letGo); document.addEventListener('pointerlockchange', letGo); addEventListener('blur', letGo);
let hold = false; addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey) return; codes[e.code] ??= tr(e); if (/INPUT|TEXTAREA/.test(e.target.tagName) || !$('menu').hidden) return; const k = tr(e); if (!k) return; if (mini) { if (!e.repeat && (k === ' ' || k === 'enter')) { e.preventDefault(); mDown(); } if (k === 'escape') endMini(); return; } if (fpDuel()) { if (e.repeat) return; const m = duel.me; if ('wasd'.includes(k)) keys[k] = true; if (k === ' ') hit(m, 'press'); if (k === 'shift') hit(m, 'parry'); if (/^arrow(left|right|up)$/.test(k)) duel.aim(m, k === 'arrowleft' ? 'l' : k === 'arrowright' ? 'r' : 't'); if (/^arrow| /.test(k)) e.preventDefault(); return; } if (duel) { if (e.repeat) return; const two = mode === 'hot', m = hands()[0]; if (k === 'a' || (!two && k === ' ')) hit(two ? 0 : m, 'press'); if (k === 's' || (!two && k === 'd')) hit(two ? 0 : m, 'parry'); if (two && k === 'k') hit(1, 'press'); if (two && k === 'l') hit(1, 'parry'); if (k === ' ') e.preventDefault(); return; } keys[k] = true;
  if (k === 'f' && !e.repeat) { if (!walking) walk(true); else if (canShootSoon()) walk(false); } if (k === 'v' && walking) { fp = !fp; hud(); }
  if (k === 'c' && !e.repeat) { crouch = !crouch; hud(); } if (k === 't' && !e.repeat) $('tauntB').click(); if (k === 'q' && !e.repeat && walking) markAt(0, 0);
  if (walking) { if (k === 'z' && !e.repeat) { if (Toss.held) Toss.load = true; else grabToss(); } if (k === 'r' && !e.repeat) swing(); if (k === 'e' && !e.repeat && acts.list[0]) { acts.list[0][1](); acts(true); } if (/^arrow| /.test(k) && e.target.tagName !== 'BUTTON') e.preventDefault(); return; }
  if (!canShoot()) return; if (/^arrow/.test(k)) e.preventDefault(); if (k === ' ' && e.target.tagName !== 'BUTTON') { hold = true; e.preventDefault(); } else if (k === 'escape') { hold = false; power = 0; } });
addEventListener('keyup', () => { const k = upKey; if (k === 'z' && Toss.load) throwIt(); if (mini && (k === ' ' || k === 'enter')) { mUp(); return; } if (fpDuel()) { if (k === ' ') hit(duel.me, 'release'); if (k === 'shift') hit(duel.me, 'unparry'); keys[k] = false; return; } if (duel) { const two = mode === 'hot', m = hands()[0]; if (k === 'a' || (!two && k === ' ')) hit(two ? 0 : m, 'release'); if (two && k === 'k') hit(1, 'release'); } keys[k] = false; if (k === ' ' && hold) { hold = false; fire(); } }); addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

// ---- fighting with the mouse, a finger or the keys. Where you point is where the cue is.
const rigs = {}; function rigOf(eyes) { const f = eyes ? duel.f[duel.me] : air; if (!f) return null; Object.assign(rigs, { a: f.a, t: f.t, side: f.side, heavy: f.heavy && f.a === 'wind', now: time, mx: ptr.x, my: ptr.y, lf: meP_().lf }); if (jolt) { rigs.jolt = 1; jolt = 0; } return rigs; }
const ptr = { x: .4, y: 0 }, sideOf = (x, y) => { const a = (x - innerWidth / 2) / Math.min(innerWidth, innerHeight) * 2, b = (innerHeight / 2 - y) / innerHeight * 2; ptr.x = clamp(a, -1, 1); ptr.y = clamp(b, -1, 1); return b > .22 && b > Math.abs(a) * .8 ? 't' : a < 0 ? 'l' : 'r'; };
{ const c = View.canvas, F = () => fpDuel() && $('menu').hidden, me = () => duel.me, tp = new Map();
  addEventListener('contextmenu', e => { if (walking) e.preventDefault(); });
  addEventListener('mousemove', e => { if (F() && !tp.size && !locked) duel.aim(me(), sideOf(e.clientX, e.clientY)); });
  c.addEventListener('mousedown', e => { if (tp.block > performance.now()) return; if (Toss.held && walking) { if (e.button === 0) Toss.load = true; if (e.button === 2) { Toss.next(); sound('step'); } return; } if (F()) { if (!locked) duel.aim(me(), sideOf(e.clientX, e.clientY)); if (e.button === 0) hit(me(), 'press'); if (e.button === 2) hit(me(), 'parry'); } else if (e.button === 2 && walking) swing(!locked && e.clientX < innerWidth * .42 ? 'l' : 'r'); });
  addEventListener('mouseup', e => { if (e.button === 0 && Toss.load) { throwIt(); return; } if (!F()) return; if (e.button === 0) hit(me(), 'release'); if (e.button === 2) hit(me(), 'unparry'); });
  c.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' || !F()) return; const o = { x: e.clientX, y: e.clientY }; tp.set(e.pointerId, o); o.w = setTimeout(() => { if (!F() || o.done) return; o.guard = true; duel.aim(me(), sideOf(o.x, o.y)); hit(me(), 'parry'); }, 130); });
  c.addEventListener('pointermove', e => { const o = tp.get(e.pointerId); if (!o || !F()) return; if (o.guard) { duel.aim(me(), sideOf(e.clientX, e.clientY)); return; } const dx = e.clientX - o.x, dy = e.clientY - o.y; if (!o.done && Math.hypot(dx, dy) > 30) { o.done = true; clearTimeout(o.w); strike(Math.abs(dy) > Math.abs(dx) ? 't' : dx > 0 ? 'l' : 'r'); } });
  const strike = s => { duel.aim(me(), s); hit(me(), 'press'); hit(me(), 'release'); }, up = e => { const o = tp.get(e.pointerId); if (!o) return; tp.delete(e.pointerId); tp.block = performance.now() + 600; clearTimeout(o.w); if (!F()) return; if (o.guard) hit(me(), 'unparry'); else if (!o.done && e.type === 'pointerup') strike(sideOf(o.x, o.y)); };
  addEventListener('pointerup', up); addEventListener('pointercancel', up); $('cueB').onclick = () => swing(); { const b = $('tossB'); b.onpointerdown = e => { if (Toss.held) { b.setPointerCapture(e.pointerId); Toss.load = true; } else grabToss(); }; b.onpointerup = b.onpointercancel = () => { if (Toss.load) throwIt(); }; } }

// ---- the camera follows the mouse. The browser hands over the mouse after a click; if it will not, moving still turns you and the screen edges keep turning.
let locked = false, lockNo = false, everLocked = false, tapped = false, pulling = false, mouseIn = null, mouseAt = 0, mice = false;
const free = () => { if (locked) document.exitPointerLock?.(); };
{ const c = View.canvas, playing = () => $('menu').hidden && !mini && $('box').hidden && !(duel && duel.flat);
  const refused = () => { if (!everLocked) lockNo = true; };
  const grab = () => { if (locked || lockNo) return; try { const p = c.requestPointerLock ? c.requestPointerLock() : null; if (p) p.catch(refused); else if (!c.requestPointerLock) refused(); } catch { refused(); } };
  addEventListener('pointerdown', e => { mice = e.pointerType === 'mouse'; }, true);
  addEventListener('click', e => { if (!e.isTrusted || !mice || !playing() || e.target.closest?.('#box,#jeers,#tauntB,#menu')) { if (!(e.isTrusted && mice && playing() && walking)) return; } if (walking || e.target === c && tapped && G && !sim) grab(); });
  document.addEventListener('pointerlockerror', refused);
  document.addEventListener('pointerlockchange', () => { locked = document.pointerLockElement === c; pulling = false; power = 0; document.body.classList.toggle('locked', locked); if (locked && !everLocked) { everLocked = true; const h = $('lk'); h.classList.add('on'); setTimeout(() => h.classList.remove('on'), 5000); } });
  addEventListener('mousemove', e => { if (!playing()) return; const dx = clamp(e.movementX || 0, -160, 160), dy = clamp(e.movementY || 0, -160, 160);
    if (!locked) { mouseAt = time; mouseIn = e.target === c ? [e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1] : null; if (lockNo && mice && walking && mouseIn && !duel) turn(dx * 1.5, dy * 1.5); return; }
    if (fpDuel()) { ptr.x = clamp(ptr.x + dx * .006 * sens.look, -1, 1); ptr.y = clamp(ptr.y - dy * .006 * sens.look, -1, 1); duel.aim(duel.me, ptr.y > .3 && ptr.y > Math.abs(ptr.x) * .85 ? 't' : ptr.x < 0 ? 'l' : 'r'); return; }
    if (walking) { turn(dx, dy); return; }
    if (pulling) { power = clamp(power + dy / 260, 0, 1); return; }
    if (canShoot() && G.hand && e.buttons & 2) { const b = G.balls[0], k = .0011, ca = Math.cos(yaw), sa = Math.sin(yaw); let x = b[0] + (sa * dx - ca * dy) * k, y = b[1] + (-ca * dx - sa * dy) * k; x = G.hand === 3 ? -L / 2 : clamp(x, -L + R + .003, G.hand === 1 ? -L / 2 : L - R - .003); y = clamp(y, -W + R + .003, W - R - .003); if (fits(G.balls, x, y, G.hand)) G.balls[0] = [+x.toFixed(5), +y.toFixed(5), 1]; return; }
    if (mine() || !G) yaw -= dx * .0017 * sens.aim * (keys.shift ? .12 : crouch ? .22 : lift > .2 ? .45 : 1); else viewYaw -= dx * .0025; if (!top) pitch = clamp(pitch + dy * .0022 * sens.aim * (sens.flip ? -1 : 1), .13, 1.35); });
  const turn = (dx, dy) => { const k = (eyeOn ? .45 : 1) * sens.look; hd -= dx * .0026 * k; lookUp = clamp(lookUp - dy * .0023 * k * (sens.flip ? -1 : 1), -1.35, .9); };
  document.addEventListener('mouseleave', () => { mouseIn = null; }); addEventListener('mouseout', e => { if (!e.relatedTarget) mouseIn = null; });
  c.addEventListener('mousedown', e => { if (locked && e.button === 0 && !walking && canShoot()) { pulling = true; power = 0; } });
  addEventListener('mouseup', e => { if (e.button === 0 && pulling) { pulling = false; fire(); } });
  addEventListener('blur', () => { pulling = false; mouseIn = null; }); }
function steer(dt) { if ((joy.x || joy.y) && $('joy').offsetParent === null) letGo(); // held keys, and turning at the screen's edge where the mouse can't be captured
  if (lockNo && mouseIn && time - mouseAt < .7 && document.hasFocus() && walking && !duel && $('menu').hidden && !mini) { const [x, y] = mouseIn, e = v => Math.sign(v) * Math.max(0, Math.abs(v) - .7) / .3; hd -= e(x) * 2.4 * dt; lookUp = clamp(lookUp - e(y) * .9 * dt, -1.35, .9); }
  if (!canShoot() || !$('menu').hidden) return; const a = (keys.l ? 1 : 0) - (keys.j ? 1 : 0), b = (keys.i ? 1 : 0) - (keys.k ? 1 : 0), w = (keys.w ? 1 : 0) - (keys.s ? 1 : 0);
  if (a || b) { tip.a += a * dt * .7; tip.b += b * dt * .7; const l = Math.hypot(tip.a, tip.b); if (l > .68) { tip.a *= .68 / l; tip.b *= .68 / l; } drawTip(); } if (w) { lift = clamp(lift + w * dt * .55, 0, 1); if (w < 0 && lift < .02) lift = 0; drawLift(); }
  const q = (keys.arrowleft ? 1 : 0) - (keys.arrowright ? 1 : 0); if (q) yaw += q * dt * (keys.shift ? .03 : crouch ? .06 : .36); }

// ---- every button has a key, written on the button
const KEYS = { menuB: 'M', viewB: 'V', tauntB: 'T', walkB: 'F', beer: 'B', shot: 'N', smoke: 'G', treat: 'H', crouch: 'C', crouchA: 'C', linesB: 'O', markB: 'Q', wipeB: 'X', cueB: 'R', fightB: 'Y', mX: 'Esc', singB: 'I', ctrlX: 'Esc', resume: 'M', back: 'Esc' }; // SHOW: held keys, handled elsewhere
const HELD = { mB: ' ', sw0: 'a', pa0: 's', sw1: 'k', pa1: 'l', tossB: 'z' }; function labels() { for (const k in KEYS) { const e = $(k), std = KEYS[k].toLowerCase(); if (e.closest('#hud') && !e.closest('#box') && STD.includes(std)) { e.dataset.act = std; e.dataset.key = keyName(bind[std]); } else e.dataset.key = KEYS[k]; } for (const k in HELD) $(k).dataset.label = keyName(bind[HELD[k]]); $('spin').dataset.label = ['i', 'j', 'k', 'l'].map(k => keyName(bind[k])).join(' '); $('elev').dataset.label = keyName(bind.w) + ' ' + keyName(bind.s); $('power').dataset.label = keyName(bind[' ']); acts(true); } labels();
// ---- the menu: up and down choose a line, left and right change it, Enter confirms
let mi = -1; const lines_ = () => { const sec = ['home', 'ctrl', 'lobby'].map($).find(e => !e.hidden); return [...sec.querySelectorAll('.pickr,button,input,summary')].filter(e => seen(e) && !(e.tagName === 'BUTTON' && e.closest('.pickr'))); };
function pickLine(i, show = true) { const l = lines_(); document.querySelectorAll('#menu .sel').forEach(e => e.classList.remove('sel')); mi = l.length ? clamp(i, 0, l.length - 1) : -1; const e = l[mi]; if (!e || !show) return; e.classList.add('sel'); if (e.tagName === 'INPUT') e.focus({ preventScroll: true }); else if (document.activeElement?.closest?.('#menu')) document.activeElement.blur(); e.scrollIntoView({ block: 'nearest' }); }
addEventListener('keydown', e => { if ($('menu').hidden || waiting || e.ctrlKey || e.metaKey || e.altKey) return; const k = raw(e), text = /INPUT/.test(e.target.tagName) && !/range|checkbox/.test(e.target.type); if (!/^arrow|^enter$|^ $/.test(k) || text && !/^arrow(up|down)$/.test(k)) return; const l = lines_(), el = l[mi]; if (document.activeElement?.type === 'range' && /left|right/.test(k)) return;
  e.preventDefault(); e.stopImmediatePropagation(); const beside = d => { const o = l[mi + d]; return o && el && o.parentElement === el.parentElement && el.parentElement.classList.contains('row') ? d : 0; };
  if (k === 'arrowdown') { pickLine(mi < 0 ? 0 : mi + 1 + (beside(1) && !beside(-1) ? 1 : 0)); return; } if (k === 'arrowup') { pickLine(mi < 0 ? 0 : mi - 1 - (beside(-1) ? 1 : 0)); return; }
  if (/left|right/.test(k)) { const d = k === 'arrowright' ? 1 : -1; if (mi < 0) { pickLine(0); } const q = l[mi]; if (q?.classList.contains('pickr')) q.querySelectorAll('button')[d > 0 ? 1 : 0].click(); else if (beside(d)) pickLine(mi + d); return; }
  if (e.repeat || !el) return; if (el.classList.contains('pickr')) { pickLine(mi + 1); return; } const was = $('home').hidden + '' + $('ctrl').hidden, at = mi; el.click(); if (!$('menu').hidden) pickLine($('home').hidden + '' + $('ctrl').hidden === was ? at : 0); }, true);
$('menu').addEventListener('pointerdown', () => { document.querySelectorAll('#menu .sel').forEach(e => e.classList.remove('sel')); mi = -1; });

// ---- the controls page
let waiting = null; const pct = v => Math.round(v * 100) + '%'; function drawKeys(note) { $('keyL').replaceChildren(...ACTS.flatMap(([t, ...l]) => { const h = document.createElement('b'); h.textContent = t; return [h, ...l.map(([k, n]) => { const d = document.createElement('div'), p = document.createElement('span'), b = document.createElement('button'); p.textContent = n; b.textContent = waiting === k ? 'Press a key' : keyName(bind[k]); b.className = waiting === k ? 'wait' : bind[k] !== k ? 'own' : ''; b.setAttribute('aria-label', n + ', now ' + keyName(bind[k]) + '. Change'); b.onclick = () => { waiting = waiting === k ? null : k; b.blur(); drawKeys(); }; d.append(p, b); return d; })]; })); $('keyN').textContent = note || 'Choose a key, then press the new one.'; if (mi >= 0 && !$('ctrl').hidden) pickLine(mi); }
function drawSens() { for (const k of ['look', 'aim']) { $('s_' + k).value = Math.round(sens[k] * 100); $('v_' + k).textContent = pct(sens[k]); } $('flip').checked = sens.flip; }
for (const k of ['look', 'aim']) $('s_' + k).oninput = e => { sens[k] = e.target.value / 100; $('v_' + k).textContent = pct(sens[k]); keep2(); }; $('flip').onchange = e => { sens.flip = e.target.checked; keep2(); };
$('ctrlB').onclick = () => { $('home').hidden = true; $('ctrl').hidden = false; waiting = null; drawKeys(); drawSens(); $('menu').scrollTop = 0; }; $('ctrlX').onclick = () => { waiting = null; $('ctrl').hidden = true; $('home').hidden = false; };
$('ctrlR').onclick = () => { for (const k of STD) bind[k] = k; sens.look = sens.aim = 1; sens.flip = false; waiting = null; index(); keep2(); labels(); drawSens(); drawKeys('Everything is back to standard.'); };
addEventListener('keydown', e => { if (!waiting || $('ctrl').hidden) return; e.preventDefault(); e.stopImmediatePropagation(); if (e.repeat) return; const k = raw(e), n = waiting; if (k === 'escape') { waiting = null; drawKeys(); return; } if (!k || /^([0-9+-]|enter|tab|control|alt|altgraph|meta|os|dead|process|unidentified|f\d+|contextmenu)$/.test(k)) { drawKeys('That key can\'t be used. Try another one.'); return; }
  const o = inv[k], was = bind[n]; bind[n] = k; if (o && o !== n) bind[o] = was; waiting = null; index(); keep2(); labels(); const nm = c => ACTS.flatMap(g => g.slice(1)).find(a => a[0] === c)[1]; drawKeys(o && o !== n ? 'Swapped: "' + nm(o) + '" is now on ' + keyName(was) + '.' : 'Saved.'); }, true);
const seen = e => e.offsetParent !== null && !e.disabled;
addEventListener('keydown', e => { const t = e.target, k = e.key === 'Escape' ? 'esc' : raw(e), g = tr(e); if (/INPUT|TEXTAREA/.test(t.tagName) && t.type !== 'range') { if (k === 'enter' && t.id === 'code') $('join').click(); if (k === 'esc') t.blur(); return; } if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (k === 'tab' && locked) { e.preventDefault(); free(); return; }
  if (!$('box').hidden && (k === '+' || k === '-')) { $('vol').value = +$('vol').value + (k === '+' ? 8 : -8); $('vol').oninput({ target: $('vol') }); e.preventDefault(); return; }
  const go = b => { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) { if (document.activeElement !== document.body) document.activeElement?.blur?.(); b.click(); } };
  for (const p of ['#jeers', '#box', '#menu', '#hud']) for (const b of document.querySelectorAll(p + ' [data-key]')) if ((b.dataset.act ? b.dataset.act === g : b.dataset.key.toLowerCase() === k) && seen(b)) return go(b);
  if (k === 'esc' && !$('jeers').hidden) { $('jeers').hidden = true; e.stopImmediatePropagation(); return; } if (k === 'esc' && $('menu').hidden && !mini && !duel) { e.stopImmediatePropagation(); openMenu(); }
  if ((k === '+' || k === '-') && $('menu').hidden && !mini && !duel) { const w = walking ? 'look' : 'aim'; sens[w] = clamp(Math.round((sens[w] + (k === '+' ? .1 : -.1)) * 10) / 10, .2, 3); keep2(); toast((walking ? 'Looking' : 'Aiming') + ' speed ' + pct(sens[w]), 1200); return; }
  if (g === 'u' && canShoot()) { tip.a = tip.b = 0; drawTip(); } }, true);

// ---- main loop
let viewYaw = 0, last = 0, idle = 0; const still = matchMedia('(prefers-reduced-motion:reduce)').matches, eye = new THREE.Vector3(1.6, .7, 2.2), look = new THREE.Vector3(), eg = new THREE.Vector3(), lg = new THREE.Vector3();
const showcase = rack(); showcase[0] = [-.35, -.2, 1];
function tick(dt) {
  time += dt; tickAt = performance.now(); const c = View.cam; if (mini && $('menu').hidden) { mini.tick_(dt); if (mini.over) endMini(mini.over); }
  steer(dt); smoulder(dt); if (hold) power = Math.min(1, power + dt * .55);
  const menu = !$('menu').hidden, me = G && cur(), P = me || guest, meP = G ? G.pl[seatMe()] || G.pl[0] : guest, theirs = mode === 'net' && G && G.turn !== meSeat, ai = mode === 'ai' && G && G.turn === 1, ready = G && !G.fetch && !G.carry;
  if (sim) { liveT += dt; while (sim.t < liveT && sim.active) sim.step(); while (evI < sim.ev.length) { const e = sim.ev[evI++]; sound(e.k, e.v); if (e.v > 2) View.kick(e.k === 'cue' ? e.v * .0006 : e.v * .0004); if (e.k === 'cue') { const q = sim.b[0]; View.addPuff(G.balls[0][0], .04, -G.balls[0][1], 2); } } View.balls3(sim.b, dt); live = sim.active ? 0 : live + dt; if (live > .6) finish(); }
  else View.balls3((G ? G.balls : showcase).map((b, i) => !i && G && G.fetch ? { x: G.fetch.x, y: G.fetch.y, z: G.fetch.z, on: 1 } : { x: b[0], y: b[1], on: b[2] }), dt);
  if (!G) guest.bac = Math.max(0, guest.bac - dt * .006);
  // walking
  if (walking && !menu && !mini) { let f = joy.y + ((keys.w || !duel && keys.arrowup) ? 1 : 0) - ((keys.s || !duel && keys.arrowdown) ? 1 : 0), q = joy.x + ((keys.d) ? 1 : 0) - ((keys.a) ? 1 : 0); if (!duel) { if (keys.arrowleft) hd += dt * 2; if (keys.arrowright) hd -= dt * 2; } const l = Math.hypot(f, q), dz = clamp(meP.bac - .7, 0, 2), h = hd + dz * .15 * Math.sin(time * 1.6) + dz * .08 * Math.sin(time * 2.7);
    const top = fpDuel() ? { idle: 2.1, recover: 1.4, swing: 1.5 }[duel.f[duel.me].a] ?? (['wind', 'parry'].includes(duel.f[duel.me].a) ? 1.15 : 0) : (keys.shift ? 3.4 : 2.1) * (crouch ? .5 : 1), v = Math.min(1, l) * top; my.sp += (v - my.sp) * Math.min(1, dt * 9); if (l > .05) { f /= l; q /= l; const wx = Math.sin(h) * f - Math.cos(h) * q, wz = Math.cos(h) * f + Math.sin(h) * q; my.x += wx * my.sp * dt; my.z += wz * my.sp * dt; my.face = Math.atan2(wx, wz); Bar.avoid(my, seatMe()); Bar.push(my); } else if (fp) my.face = hd;
    const o = Math.floor(my.ph / Math.PI); if (my.sp > .2) my.ph += dt * (3 + my.sp * 3.2); if (Math.floor(my.ph / Math.PI) !== o) sound('step'); }
  else my.sp = 0;
  my.carry = !!(G && G.carry && mine()); acts();
  const cb = G ? G.balls[0] : showcase[0], tc = camT > 0 && !menu && !sim && !!Bar.crew[G ? seatMe() : 0], aiming = ready && !sim && G.over === null && !menu && !G.fight, cueView = !tc && aiming && !walking && !theirs && !ai;
  let x = cb[0], y = cb[1], ang = yaw, pw = power, ta = tip.a, tb = tip.b, el = Math.sin(lift * Math.PI / 3); const ra = remote && remote.a;
  if (theirs && ra && !sim) { ang = ra.yaw; pw = ra.p; if (G.hand) { x = ra.x; y = ra.y; } ta = ra.a; tb = ra.b; el = ra.s; if (aiming && G.hand) G.balls[0] = [x, y, 1]; yaw = ang; }
  const sw = aiming ? ang + (theirs ? 0 : sway(P, time)) : ang, dx = Math.cos(sw), dy = Math.sin(sw), showCue = aiming && !(walking && !theirs && !ai) && !(theirs && !ra) && (cueView || tc || !!Bar.crew[G.turn]?.ready);
  camT -= dt; airTick(dt); if (!menu) { if (G && G.fight && (!duel || duel.guest)) brawl(); if (duel) brawlTick(dt); }
  if (mode === 'ai' && cueView) { aiJeer -= dt; if (aiJeer < 0) { aiJeer = 16 + rnd() * 26; aiTaunt(); } }
  const jump = cueView && lift > .2;
  const demo = menu && !$('home').hidden, P2 = G && G.pl[G.turn], ly = lay(x, y, dx, dy, theirs || ai ? Math.asin(clamp(el, 0, .95)) / (Math.PI / 3) : lift, P2 && P2.br, crouch && cueView && !top), dl = demo ? { x: -.35, y: -.2, dx: 1, dy: 0, ...lay(-.35, -.2, 1, 0, 0, br[picking]) } : null;
  if (demo) View.aim({ ...dl, pull: .3, a: 0, b: 0, len: 0 }); else if (showCue && !tc) { let land = null, fl = null; const k = spinMax(P) / .68; if (jump && lines) { fl = flight(x, y, dx, dy, .25 + (powMax(P) - .25) * Math.pow(pw || .5, 1.7), ta * k, tb * k, el); land = fl.land || { x: fl.x, y: fl.y }; } View.flight(fl && fl.pts); View.ghostCue(jump ? .24 : 1); View.aim({ x, y, dx, dy, pull: pw, a: ta * .7, b: tb * .7, el: ly.el, low: crouch && cueView && !top, land, len: cueView && lines ? guideLen(P) : 0, guide: guide(x, y, dx, dy) }); } else { View.aim(null); View.flight(null); View.ghostCue(1); }
  View.handRing.visible = !!(cueView && G.hand); if (View.handRing.visible) { View.handRing.position.copy(View.v3(x, y, .0026)); View.handRing.scale.setScalar(1 + .08 * Math.sin(time * 5)); }
  if (mode === 'net' && table && time - lastAim > .07) { lastAim = time; const o = {}; if (mine()) o.a = !walking && ready ? [sw, power, x, y, tip.a, tip.b, el].map(v => +v.toFixed(5)) : null; o.w = walking ? [my.x, my.z, my.face].map(v => +v.toFixed(3)) : null; if (o.a || o.w || lastW) table.presence(o).catch(() => {}); lastW = !!(o.a || o.w); }
  // camera
  const low = crouch && !Bar.sipping, inF = !!duel && duel.flat && !menu, eyes = fpDuel() && !menu; const tall = innerHeight > innerWidth, asp = innerWidth / innerHeight; let up = 0, fov = tall ? 58 : 45, snap = false;
  if (menu) { const t = still ? 0 : Math.sin(time * .3) * .12; eg.set(tall ? 1.15 + t : .1 + t, .28, tall ? 3.6 : 3.5); lg.set(tall ? 1.0 : .28, tall ? -1.2 : -.12, 1.4); if (tall) fov = 74; }
  else if (inF) { eg.set(0, tall ? .75 : .5, tall ? -.35 : .16); lg.set(0, Pool.FLOOR + (tall ? .55 : .74), 2.2); fov = tall ? 70 : 52; }
  else if (mini) { const q = mini.cam(tall); eg.copy(q.eye); lg.copy(q.look); fov = q.fov; }
  else if (tc) { const m = Bar.crew[G ? seatMe() : 0], e = Bar.front(m); eg.copy(e); lg.set(m.x, Pool.FLOOR + .78, m.z); fov = tall ? 66 : 50; }
  else if (walking) { const f = Math.floor(0), cx = Math.sin(hd), cz = Math.cos(hd), bob = Math.min(1, my.sp / 1.5); if (fp || eyes) { fov = tall ? 72 : 62; const h = eyes && duel.f[duel.me].a === 'ko' ? Pool.FLOOR + .24 : crouch ? Pool.FLOOR + .93 : Pool.FLOOR + 1.42; eyeH += (h - eyeH) * Math.min(1, dt * 9); eg.set(my.x + cx * .06, eyeH + Math.abs(Math.sin(my.ph)) * .014 * bob, my.z + cz * .06); if (crouch) { eg.x += cx * .16; eg.z += cz * .16; } lg.set(eg.x + cx * Math.cos(lookUp), eg.y + Math.sin(lookUp), eg.z + cz * Math.cos(lookUp)); snap = true; } else { fov = tall ? 62 : 52; const d = (tall ? 3 : 2.7) * zoom, p = clamp(.36 - lookUp * .6, .05, 1.2); eg.set(clamp(my.x - cx * d * Math.cos(p), -4.35, 4.35), Pool.FLOOR + 1.0 + d * Math.sin(p), clamp(my.z - cz * d * Math.cos(p), -3.6, 3.6)); lg.set(my.x + cx * .3, Pool.FLOOR + 1.05, my.z + cz * .3); } }
  else if (top) { const f = Math.tan(View.cam.fov * Math.PI / 360), need = tall ? Math.max((L + .62) / f, (W + .25) / (f * asp)) : Math.max((W + .46) / f, (L + .5) / (f * asp)); eg.set(0, need * zoom ** .5, tall ? 0 : .001); lg.set(0, 0, 0); up = tall ? 1 : 0; if (tall) eg.x = -.001; }
  else if (aiming && (theirs || ai)) { const a = ang + .95, d = (tall ? 2.6 : 2.0) * zoom, m = Bar.crew[G.turn]; eg.set(clamp(x + Math.cos(a) * d, -3.6, 3.6), .62, clamp(-y - Math.sin(a) * d, -2.0, 2.6)); lg.set((x + (m ? m.x : 0)) / 2, .02, (-y + (m ? m.z : 0)) / 2); }
  else if (G && (G.fetch || G.carry) && !sim && !G.fight) { const m = Bar.crew[G.turn] || { x: 0, z: 0 }; eg.set(m.x * .3 + (m.x > 0 ? -1.4 : 1.4), 1.25, m.z > 0 ? -1.9 : 2.5); lg.set(m.x * .8, -.1, m.z * .8); }
  else if (!cueView) { const d = (tall ? 2.7 : 2.15) * zoom, p = Math.max(pitch, .5), a = yaw + viewYaw - .5, q = sim && sim.b[0].on ? sim.b[0] : null; eg.set(-Math.cos(a) * d * Math.cos(p), d * Math.sin(p), Math.sin(a) * d * Math.cos(p)); lg.set(q ? q.x * .3 : 0, q && q.off ? -.4 : 0, q ? -q.y * .3 : 0); }
  else if (jump) { viewYaw = 0; const d = (tall ? 1.25 : .95) * zoom, cx = Math.cos(ang), cy = Math.sin(ang), side = .1; eg.copy(View.v3(x - cx * d - cy * side, y - cy * d + cx * side, crouch ? .3 : .52)); lg.copy(View.v3(x + cx * .5, y + cy * .5, 0)); fov = tall ? 56 : 44; }
  else if (low) { viewYaw = 0; const d = (tall ? 1.0 : .92) * zoom, a = ang + lift * .5, cx = Math.cos(a), cy = Math.sin(a), h = Math.max(.134 + lift * .2, R + d * ly.el + .05); fov = tall ? 42 : 30; eg.copy(View.v3(x - cx * d, y - cy * d, h)); lg.copy(View.v3(x + cx * 1.3, y + cy * 1.3, .012)); if (!still) { eg.y += Math.sin(time * 1.6 + 1) * .0004; } }
  else { viewYaw = 0; const d = (tall ? 1.35 : 1.0) * zoom, a = ang + lift * .5, cx = Math.cos(a), cy = Math.sin(a), pp = Math.max(pitch, lift * 1.0 > .1 ? .3 : 0); eg.copy(View.v3(x - cx * d * Math.cos(pp), y - cy * d * Math.cos(pp), .06 + d * Math.sin(pp))); lg.copy(View.v3(x + cx * .42, y + cy * .42, 0)); if (!still) { eg.y += Math.sin(time * 1.6 + 1) * .0012; } }
  eyeOn = low && !menu && !tc && !jump && !duel && (walking ? fp : cueView && !top); if (eyeOn) fov *= walking ? .52 : .6; $('lid').classList.toggle('shut', eyeOn || eyes && duel.f[duel.me].a === 'ko' && koT > .5);
  const dr = !menu && !still && !mini ? clamp((meP.bac - .6) / 2.2, 0, 1) : 0, see = !menu && !mini;
  const k = snap && settled > .35 ? 1 : 1 - Math.exp(-dt * (snap ? 14 : cueView && !top && idle > .5 ? 16 : walking ? 9 : 4)); settled = snap ? settled + dt : 0; idle = cueView ? idle + dt : 0; eye.lerp(eg, k); look.lerp(lg, k);
  if (Math.abs(c.fov - fov) > .05) { c.fov += (fov - c.fov) * Math.min(1, dt * 6); c.updateProjectionMatrix(); }
  c.position.copy(eye); c.up.set(up ? 1 : 0, up ? 0 : 1, top && !tall && !menu && !walking ? -1 : 0).normalize(); c.lookAt(look); if (eyes) { const m = duel.f[duel.me]; roll += ((m.a === 'ko' ? 1.15 : m.a === 'stun' && !still ? Math.sin(time * 5) * .09 : 0) - roll) * Math.min(1, dt * (m.a === 'ko' ? 4 : 7)); c.rotateZ(roll); } roll2 *= Math.exp(-dt * 5); if (roll2 && !menu) c.rotateZ(roll2); if (dr) c.rotateZ(Math.sin(time * .8) * .022 * dr); if (walking && fp && !mini) c.rotateZ(Math.sin(my.ph) * .002 * Math.min(1, my.sp)); Bar.pov(dt, { cam: c, t: time, pov: !menu && !mini && !duel && !tc && (walking ? fp : cueView && !top), calm: meP.calm, burn: meP.burn, low: eyeOn, hush: power > .04 || !!sim && !walking, pid: G ? G.pl[seatMe()].an : an[0] }); c.updateMatrixWorld();
  const cbw = sim ? sim.b[0] : { x, y, z: 0 }, seat = seatMe();
  const ctx = { ids: menu ? [an[picking], null] : G ? [G.pl[0].an, G.pl[1] ? G.pl[1].an : null] : [an[0], null], G, sim, me: meSeat, own: !theirs && !ai, mini: menu ? null : mini, lf: meP.lf, walk: walking && !menu ? { seat: G ? seat : 0 } : null, my, remote, seat: G ? G.turn : 0, aim: aiming && !(walking && !theirs && !ai) && !(theirs && !ra) ? { x, y, dx, dy, pull: pw, ...ly } : null, bridge: demo ? { ...dl, id: an[picking] } : cueView && showCue ? { x, y, dx, dy, b: tb, lf: G.pl[G.turn].lf, id: G.pl[G.turn].an, ...ly } : null, view: cueView ? { x, z: -y, ang: Math.atan2(Math.cos(ang), -Math.sin(ang)) } : null, hide: menu || tc ? -1 : walking ? (fp ? (G ? seat : 0) : -1) : cueView ? G.turn : -1, cueBall: { x: cbw.x, y: (cbw.z || 0), z: -cbw.y }, menu, duel: inF ? duel : null, brawl: eyes ? { d: duel, foe: duel.foe, i: 1 - duel.me } : null, rig: rigOf(eyes), left: mode === 'hot' ? 0 : Math.min(meSeat, 1), fp: fp && !tc, cam: c, guest };
  let pip = null; if (demo) { const w = tall ? 132 : 230, h = tall ? 132 : 200, hp = View.v3(dl.x - dl.l, dl.y, .02); pip = { x: tall ? 12 : innerWidth - w - 22, y: tall ? 12 : innerHeight - h - 22, w, h, solo: [View.cue, Bar.bg], eye: hp.clone().add(new THREE.Vector3(.17, .15, .13)), at: hp.clone().add(new THREE.Vector3(-.01, .005, -.03)) }; } else { const j = !menu && G && Bar.crew.findIndex((a, i) => a && a.poseT > 0 && Bar.taunts.includes(a.pose) && !(i === (mode === 'hot' ? -1 : seatMe()))), a = j >= 0 && Bar.crew[j]; if (a && !(walking && fp && !tc)) { const w = Math.round(Math.min(230, innerWidth * .46)), h = Math.round(w * 1.12), b = $('tauntB').getBoundingClientRect(); pip = { x: Math.round(innerWidth - 12 - w), y: Math.round(b.bottom + 8), w, h, eye: Bar.front(a), at: new THREE.Vector3(a.x, Pool.FLOOR + .74, a.z) }; } }
  if (!pip && jump && !demo) { const w = Math.round(Math.min(300, innerWidth * .52)), h = Math.round(w * .5), b = $('tauntB').getBoundingClientRect(), m = View.v3(x + Math.cos(ang) * .27, y + Math.sin(ang) * .27, .055), s = Math.sin(ang) * 0 + (y * Math.cos(ang) - x * Math.sin(ang) > 0 ? -1 : 1); pip = { x: Math.round(innerWidth - 12 - w), y: Math.round(b.bottom + 8), w, h, side: 1, at: m, eye: View.v3(x + Math.cos(ang) * .27 - Math.sin(ang) * s * .6, y + Math.sin(ang) * .27 + Math.cos(ang) * s * .6, .12) }; }
  ctx.pip = !!pip && !pip.side; const pe = $('pip'); pe.hidden = !pip; if (pip) { pe.style.cssText = `left:${pip.x}px;top:${pip.y}px;width:${pip.w}px;height:${pip.h}px`; const l = demo ? '' : pip.side ? 'From the side' : Bar.line; if (pe.textContent !== l) pe.textContent = l; }
  if (!menu && !strewn) { strewn = true; [[-2.1, 1.9], [2.6, 1.2], [-3.4, -.6], [3.5, -1.6], [.4, 2.9]].forEach(([x, z]) => { const i = [2, 3, 4, 5, 7][rnd() * 5 | 0], q = Toss.launch([i, x, Pool.FLOOR + .12, z, 0, 0, 0], 'x'); q.soft = true; }); } if (!menu) Toss.step(dt, { people: hitters(), cam: c, sound, hit: struck }); Toss.root.visible = !menu && !mini; Bar.update(dt, time, ctx);
  if (G && G.carry && !sim) { const b = View.balls[0]; b.visible = true; b.position.copy(Bar.carryPos(ctx)); b.userData.hl.visible = false; }
  const mk = G && !sim && !menu && (G.fetch ? { x: G.fetch.x, h: Math.max(G.fetch.z, -.05), z: -G.fetch.y } : null); View.mark.visible = !!mk; if (mk) { View.mark.position.set(mk.x, mk.h + .32 + Math.sin(time * 5) * .04, mk.z); View.mark.rotation.y = time * 2; View.mark.scale.setScalar(clamp(View.mark.position.distanceTo(c.position) / 2.6, .22, 1.3)); }
  $('knob').style.transform = `translateY(${power * ($('power').clientHeight - 62)}px)`; $('knob').textContent = power > .03 ? Math.round(power * 100) : 'Pull';
  View.frame(dt, time, { pip, haze: G ? G.haze : .3, drunk: eyeOn ? dr * .12 : dr, warm: see ? clamp(meP.bac / 1.3, 0, 1) * (eyeOn ? .5 : 1) : 0, shakes: see ? shakes(meP) * (eyeOn ? .6 : 1) : 0, low: eyeOn || mini, smoking: !G || G.pl.some(p => p.calm > 0) });
}
let tickAt = 0, eyeH = .6, settled = 0, lastW = false;
function loop(t) { const dt = Math.min(.05, (t - last) / 1000 || 0); last = t; if (!window.POOL_PAUSE) tick(dt); requestAnimationFrame(loop); }
window.PoolGame = { get remote() { return remote; }, tick, dare(i) { play1(i, Bar.guests[0]); return mini; }, get mini() { return mini; }, endMini, me: () => meP_(), ruckus, hit, scrap, swing, get air() { return air; }, get duel() { return duel; }, behind, taunt, aiTaunt, my, walk, pickUp, putDown, acts: () => acts.list.map(a => a[0]), look(h, u) { hd = h; lookUp = u; }, set lift(v) { lift = v; drawLift(); }, set fp(v) { fp = v; }, get walking() { return walking; }, grabToss, throwIt, backAt, hitters, get stun() { return stun; }, get burn() { return $('hot').style.opacity; }, get cam() { return { hd, lookUp, yaw, power, locked, lockNo, tip, lift }; }, set lockNo(v) { lockNo = v; }, get G() { return G; }, set G(g) { G = g; hud(); }, get busy() { return !!sim; }, aim(a) { yaw = a; }, fire(p) { power = p; fire(); }, tip(a, b) { tip = { a, b }; drawTip(); }, resolve };
const boot = d => { if (d && d.G && d.mode) { mode = d.mode; G = d.G; G.rep = null; closeMenu(); arrive(); } else { let t = null; try { t = JSON.parse(store.get('table')); } catch {} if (t && t.code) { $('home').hidden = true; $('lobby').hidden = false; enter(t.code, t.host); } } };
if (window.claude?.hot?.ready) claude.hot.ready(boot); else boot(window.claude?.hot?.data);
who(); pickLine(0); requestAnimationFrame(loop);
}
