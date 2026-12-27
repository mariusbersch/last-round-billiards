// A cue fight as plain timing rules. Hold to wind up, let go to strike, parry just before it lands.
{
const SWING = 0.17, WINDMIN = 0.26, WINDMAX = 1.25, RECOVER = 0.38, STUN = 1.05, HURT = 0.45;
window.Duel = class {
  constructor(a, b) { this.f = [a, b].map(o => ({ hp: o.hp, max: o.hp, win: o.win, remote: !!o.remote, a: 'idle', t: 0, safe: 0, want: false, pars: 0 })); this.ev = []; this.think = 1.4; this.plan = 0; }
  get loser() { return this.f.findIndex(f => f.hp <= 0); }
  go(i, a) { const f = this.f[i]; f.a = a; f.t = 0; this.ev.push({ k: a, i }); }
  press(i) { if (this.f[i].a === 'idle' && this.loser < 0) { this.f[i].want = false; this.go(i, 'wind'); } }
  release(i) { if (this.f[i].a === 'wind') this.f[i].want = true; }
  parry(i) { if ((this.f[i].a === 'idle' || (this.f[i].a === 'wind' && this.f[i].t < .9)) && this.loser < 0) this.go(i, 'parry'); } // you may bail out of a wind-up
  hurt(i, hp) { const f = this.f[i]; f.hp = hp ?? f.hp - 1; f.safe = .7; this.go(i, f.hp > 0 ? 'hurt' : 'ko'); }
  land(i) { const g = this.f[1 - i]; if (g.remote || g.a === 'ko') return; // the one being hit decides, on their own screen
    if (g.a === 'parry' && g.t <= g.win) { g.pars++; this.go(i, 'stun'); g.a = 'idle'; g.t = 0; g.safe = .25; this.ev.push({ k: 'clink', i: 1 - i }); } else if (g.safe <= 0) this.hurt(1 - i); }
  step(dt) { this.f.forEach((f, i) => { f.t += dt; f.safe -= dt;
      if (f.a === 'wind' && ((f.want && f.t >= WINDMIN) || f.t > WINDMAX) && !f.remote) this.go(i, 'swing');
      else if (f.a === 'swing' && f.t >= SWING) { f.a = 'recover'; f.t = 0; this.land(i); }
      else if (f.a === 'recover' && f.t > RECOVER || f.a === 'parry' && f.t > f.win + .34 || f.a === 'stun' && f.t > STUN || f.a === 'hurt' && f.t > HURT) { f.a = 'idle'; f.t = 0; } });
    const e = this.ev; this.ev = []; return e; }
  bot(i, dt, skill = .5) { const f = this.f[i], g = this.f[1 - i]; if (this.loser >= 0) return; this.think -= dt;
    if (g.a === 'swing' && !this.seen) { this.seen = true; if (f.a === 'idle' && Math.random() < skill || f.a === 'wind' && Math.random() < skill * .5) this.parry(i); } if (g.a !== 'swing') this.seen = false;
    if (f.a === 'wind' && f.t > this.plan) this.release(i); if (f.a === 'idle' && (this.think <= 0 || g.a === 'stun' && f.t > .12)) { this.plan = g.a === 'stun' ? .27 : Math.random() < .3 ? .28 : .35 + Math.random() * .65; this.think = .5 + Math.random() * 1.1; this.press(i); } }
};
}
