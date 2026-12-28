// A cue fight as plain rules: wind up, strike from the left, the right or above, hold a guard, parry at the last moment.
{
const WINDMIN = 0.2, WINDMAX = 1.5, HEAVY = 0.62, RECOVER = 0.34, STUN = 1.15, HURT = 0.42, REACH = 1.5, MIR = { l: 'r', r: 'l', t: 't' }, SIDES = ['l', 'r', 't'];
window.Duel = class {
  // flat: two players on one screen. No sides and no walking there, only timing.
  constructor(a, b, flat) { this.flat = !!flat; this.f = [a, b].map(o => ({ hp: o.hp, max: o.hp, win: o.win, remote: !!o.remote, sw: o.sw || (flat ? .17 : .34), flat: !!flat, a: 'idle', t: 0, safe: 0, want: false, pars: 0, blks: 0, tired: 0, side: 'r', heavy: false, hold: false, last: -9, x: 0, z: 0, sp: 0 })); this.ev = []; this.think = 1.2; this.plan = 0; this.now = 0; this.str = 1; this.strT = 0; this.heat = 0; }
  get loser() { return this.f.findIndex(f => f.hp <= 0); }
  get gap() { const [a, b] = this.f; return this.flat ? 0 : Math.hypot(a.x - b.x, a.z - b.z); }
  go(i, a) { const f = this.f[i]; f.a = a; f.t = 0; this.ev.push({ k: a, i }); }
  aim(i, s) { const f = this.f[i]; if (f.side === s || !['idle', 'wind', 'parry'].includes(f.a)) return; f.side = s; if (f.a !== 'idle') this.ev.push({ k: 'side', i }); if (f.a === 'parry') f.t = Math.max(f.t, f.win * .5); }
  press(i) { const f = this.f[i]; if (this.loser < 0 && (f.a === 'idle' || f.a === 'parry' && !this.flat)) { f.want = f.hold = f.heavy = false; this.go(i, 'wind'); } }
  release(i) { if (this.f[i].a === 'wind') this.f[i].want = true; }
  parry(i) { const f = this.f[i]; if (this.loser >= 0) return; f.hold = true; if (f.a === 'idle' || f.a === 'wind' && f.t < .9 || !this.flat && f.a === 'recover' && f.t > .16) { const spam = !this.flat && this.now - f.last < .45; f.last = this.now; this.go(i, 'parry'); if (spam) f.t = f.win; } } // hammering the button only gives you a plain guard
  unparry(i) { this.f[i].hold = false; }
  hurt(i, hp) { const f = this.f[i]; f.hp = hp ?? Math.max(0, f.hp - (this.f[1 - i].heavy ? 2 : 1)); f.safe = .55; f.tired = 0; this.go(i, f.hp > 0 ? 'hurt' : 'ko'); }
  land(i) { const f = this.f[i], g = this.f[1 - i]; if (g.remote || g.a === 'ko') return; // the one being hit decides, on their own screen
    if (this.gap > REACH) { this.ev.push({ k: 'miss', i }); return; }
    if (g.a === 'parry' && (this.flat || g.side === MIR[f.side])) {
      if (g.t <= g.win) { g.pars++; g.tired = 0; this.go(i, 'stun'); g.a = 'idle'; g.t = 0; g.safe = .25; this.ev.push({ k: 'clink', i: 1 - i }); return; }
      if (!this.flat) { g.blks++; g.tired += f.heavy ? 3 : 1; f.a = 'recover'; f.t = -.2; this.ev.push({ k: 'block', i: 1 - i }); if (g.tired >= 3) { g.tired = 0; g.hold = false; this.go(1 - i, 'stun'); } return; } } // a heavy blow or three light ones break a guard
    if (g.safe <= 0) this.hurt(1 - i); }
  step(dt) { this.now += dt; this.f.forEach((f, i) => { f.t += dt; f.safe -= dt; f.tired = Math.max(0, f.tired - dt * .3);
      if (f.a === 'wind' && !this.flat && f.t > HEAVY && !f.heavy && !f.remote) { f.heavy = true; this.ev.push({ k: 'heavy', i }); }
      if (f.a === 'wind' && ((f.want && f.t >= WINDMIN) || f.t > (this.flat ? 1.25 : WINDMAX)) && !f.remote) this.go(i, 'swing');
      else if (f.a === 'swing' && f.t >= f.sw) { f.a = 'recover'; f.t = 0; this.land(i); }
      else if (f.a === 'parry' && !this.flat) { if (!f.hold && f.t > .3 && !f.remote) { f.a = 'idle'; f.t = 0; this.ev.push({ k: 'idle', i }); } }
      else if (f.a === 'recover' && f.t > RECOVER || f.a === 'parry' && f.t > f.win + .34 || f.a === 'stun' && f.t > STUN || f.a === 'hurt' && f.t > HURT) { f.a = 'idle'; f.t = 0; } });
    const e = this.ev; this.ev = []; return e; }
  bot(i, dt, skill = .5) { const f = this.f[i], g = this.f[1 - i], R = Math.random; if (this.loser >= 0) return; this.think -= dt; this.heat = Math.max(0, this.heat - dt * .55); const near = this.gap < REACH - .06;
    if (this.flat) { if (g.a === 'swing' && !this.seen) { this.seen = true; if (f.a === 'idle' && R() < skill || f.a === 'wind' && R() < skill * .5) this.parry(i); } if (g.a !== 'swing') this.seen = false; }
    else { // reads your wind-up and may guard the side it sees, so changing sides late fools it
      if (g.a === 'wind' && (g.t > .2 || this.heat > .9 && g.t > .1) && !this.read && this.gap < 1.9) { this.read = true; if ((f.a === 'idle' || f.a === 'wind' && this.heat > .9) && R() < Math.min(.9, skill + this.heat * .2)) { this.aim(i, R() < .82 ? MIR[g.side] : SIDES[R() * 3 | 0]); this.parry(i); } }
      if (g.a === 'swing' && !this.seen) { this.seen = true; this.heat = Math.min(4, this.heat + 1); if ((f.a === 'idle' || f.a === 'wind' && this.heat > 1.3) && near && R() < Math.min(.85, skill * .25 + (this.heat - 1) * .45)) { this.heat *= .6; this.aim(i, MIR[g.side]); this.parry(i); } }
      if (g.a !== 'swing') this.seen = false; if (g.a !== 'wind' && g.a !== 'swing') { this.read = false; if (f.a === 'parry') { this.unparry(i); this.think = Math.min(this.think, this.heat > .9 ? 0 : .12 + R() * .3); } }
      if (f.a === 'wind' && this.feint && f.t > this.plan * .5) { this.feint = false; this.aim(i, SIDES.filter(s => s !== f.side)[R() * 2 | 0]); } }
    if (f.a === 'wind' && f.t > this.plan) this.release(i);
    if (f.a === 'idle' && near && (this.think <= 0 || g.a === 'stun' && f.t > .12)) { this.plan = g.a === 'stun' || this.heat > .9 && g.a === 'recover' ? .2 : R() < .25 ? .3 : .38 + R() * .55; this.think = this.flat ? .5 + R() * 1.1 : .8 + R() * 1.3; this.feint = !this.flat && R() < .28; if (!this.flat) f.side = g.a === 'parry' ? SIDES.filter(s => s !== MIR[g.side])[R() * 2 | 0] : SIDES[R() * 3 | 0]; this.press(i); }
    // footwork: close in to strike, step back after, drift sideways
    this.strT -= dt; if (this.strT < 0) { this.strT = .7 + R() * 1.4; this.str = R() < .5 ? -1 : 1; this.back = R() < .3; }
    const want = g.a === 'stun' ? 1.12 : this.back && this.think > .3 ? 1.85 : 1.27, stop = ['stun', 'hurt', 'ko', 'swing', 'recover'].includes(f.a); this.mv = stop ? [0, 0] : [Math.max(-1, Math.min(1, (this.gap - want) * 4)) * (f.a === 'idle' ? 1 : .6), this.str * .3]; }
};
Duel.MIR = MIR; Duel.REACH = REACH;
}
