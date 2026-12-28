// Pool physics. SI units; table centred on 0,0; x = long axis, y = short axis, z = up.
// Uses only + - * / and sqrt, so every browser computes exactly the same shot.
(function (root) {
  const R = 0.028575, L = 1.27, W = 0.635, G = 9.81, DT = 1 / 2000;
  const MU_SLIDE = 0.34, MU_ROLL = 0.0175, SPIN_DECAY = 9;
  const E_BALL = 0.95, MU_RAIL = 0.34, GRIP_BALL = 1.6; // extra grip on rails and between balls
  const sqrt = Math.sqrt, abs = Math.abs;

  const CM = 0.084, SM = 0.066; // where the noses stop at corner and side pockets
  const pockets = [], segs = [], cushions = [];
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) pockets.push({ x: sx * (L + 0.022), y: sy * (W + 0.022), r: 0.056 });
  for (const sy of [-1, 1]) pockets.push({ x: 0, y: sy * (W + 0.06), r: 0.05 });
  const cj = [0.0394, 0.0308], sj = [0.0097, 0.0388]; // jaw vectors: 142 and 104 degree cuts
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    const a = [sx * (L - CM), sy * W], b = [sx * SM, sy * W];
    const a2 = [a[0] + sx * cj[0], a[1] + sy * cj[1]], b2 = [b[0] - sx * sj[0], b[1] + sy * sj[1]];
    segs.push([a, b], [a, a2], [b, b2]); cushions.push([a2, a, b, b2]);
  }
  for (const sx of [-1, 1]) {
    const a = [sx * L, W - CM], b = [sx * L, -W + CM];
    const a2 = [a[0] + sx * cj[1], a[1] + cj[0]], b2 = [b[0] + sx * cj[1], b[1] - cj[0]];
    segs.push([a, b], [a, a2], [b, b2]); cushions.push([a2, a, b, b2]);
  }

  const NOSE = R * 1.27, TOP = 0.046, EDGE_X = L + 0.17, EDGE_Y = W + 0.17, FLOOR = -0.82; // heights are for the ball's underside
  const ROOM_X = 6.75, ROOM_Y = 4.45, BAR_Y = 3.38, BAR_X = 2.35, E_SLATE = 0.5;

  // rail: how much speed a cushion gives back. fade: how much less it gives at high speed. tilt: sideways pull in m/s2.
  const TABLES = [
    { id: 'house', name: 'House table', note: 'Lively cushions, fair cloth', felt: '#157f8d', side: '#0f6675', wood: '#8a3b22' },
    { id: 'tramp', name: 'The Trampoline', note: 'Cushions like rubber', rail: 1.17, fade: 0.01, felt: '#7a3f94', side: '#e0559a', wood: '#3a2230' },
    { id: 'speed', name: 'The Speedway', note: 'Balls roll forever', rail: 1.0, roll: 0.0085, slide: 0.2, felt: '#b32f35', side: '#8c2029', wood: '#2b1d1c' },
    { id: 'swamp', name: 'The Swamp', note: 'Thick, slow, grippy', rail: 0.92, roll: 0.034, slide: 0.55, grip: 0.5, spin: 14, felt: '#5a7a2c', side: '#465f22', wood: '#4a3a1e' },
    { id: 'tilt', name: 'The Crooked One', note: 'Leans towards the bar', tilt: [0.03, 0.075], felt: '#c07a2c', side: '#9c5f1f', wood: '#5a2f1a' },
    { id: 'ice', name: 'The Ice Box', note: 'Slippery, spin never dies', rail: 1.0, slide: 0.07, roll: 0.012, spin: 6, grip: 0.2, felt: '#4f8296', side: '#3d6d82', wood: '#48677a' },
  ];
  const table = id => TABLES.find(t => t.id === id) || TABLES[0];

  const PLACES = [-2.3, 2.3]; // the two tables stand side by side
  class Sim {
    constructor(pos, tb, at = 0) { this.ox = PLACES[at ? 1 : 0];
      const q = table(tb); this.k = { rail: q.rail ?? 1.03, fade: q.fade ?? 0.016, roll: q.roll ?? MU_ROLL, slide: q.slide ?? MU_SLIDE, grip: q.grip ?? MU_RAIL, spin: q.spin ?? SPIN_DECAY, tilt: q.tilt || null }; // pos: [[x, y, onTable], ...], index 0 is the cue ball
      this.b = pos.map(p => ({ x: p[0], y: p[1], z: 0, on: !!p[2], vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0, mv: false, off: false }));
      this.t = 0; this.ev = []; this.first = -1; this.potted = []; this.railAfter = false; this.air = 0;
    }
    // dx,dy: unit aim. v: speed. a,b: tip offset right / up, in ball radii. s: sine of the cue's elevation.
    strike(dx, dy, v, a, b, s = 0) {
      const q = this.b[0], k = 2.5 * v / R, c = sqrt(1 - s * s);
      q.vx = dx * v * c; q.vy = dy * v * c; q.vz = -v * s; // driven into the slate, which throws it back up
      q.wx = k * (a * s * dx - b * dy); q.wy = k * (a * s * dy + b * dx); q.wz = k * a * c; q.mv = true;
      this.ev.push({ k: 'cue', v, t: 0 });
    }
    get active() { if (this.t >= 30) return false; for (const q of this.b) if (q.on && q.mv) return true; return false; }
    ground(q) { const ax = abs(q.x), ay = abs(q.y); if (ax >= EDGE_X || ay >= EDGE_Y || q.off) return FLOOR; return (ax > L || ay > W) && q.z > 0.02 ? TOP : 0; }
    move(q, i) {
      const g = this.ground(q), h = q.z - g;
      if (h > 1e-6 || q.vz > 0.06 || q.vz < 0) { // in the air, or landing
        q.vz -= G * DT; q.x += q.vx * DT; q.y += q.vy * DT; q.z += q.vz * DT;
        const g2 = this.ground(q); if (g2 === FLOOR) q.off = true;
        if (q.z <= g2) {
          const hit = -q.vz, e = g2 === FLOOR ? 0.6 : g2 ? 0.4 : E_SLATE; q.z = g2;
          const ux = q.vx - R * q.wy, uy = q.vy + R * q.wx, u = sqrt(ux * ux + uy * uy);
          if (u > 1e-6) { const f = Math.min(this.k.slide * (1 + e) * hit, u * 2 / 7) / u, ax = -ux * f, ay = -uy * f; q.vx += ax; q.vy += ay; q.wx += 2.5 * ay / R; q.wy -= 2.5 * ax / R; }
          q.vz = hit < 0.16 ? 0 : hit * e; if (hit > 0.3) this.ev.push({ k: g2 === FLOOR ? 'floor' : 'land', v: hit, t: this.t, i });
        } else if (i === 0 && q.z > this.air) this.air = q.z;
        return;
      }
      q.vz = 0; q.z = g; const K = this.k; if (K.tilt && g === 0 && (q.vx !== 0 || q.vy !== 0)) { q.vx += K.tilt[0] * DT; q.vy += K.tilt[1] * DT; }
      const roll = g === 0 ? (q.vx * q.vx + q.vy * q.vy < 0.01 ? K.roll * 1.7 : K.roll) : // slow balls sink into the nap and settle
        g === FLOOR ? 0.035 : 0.02;
      let ux = q.vx - R * q.wy, uy = q.vy + R * q.wx; const u = sqrt(ux * ux + uy * uy), cap = K.slide * G * DT;
      if (u > 3.5 * cap) { // sliding: friction turns slip into roll
        const ax = -ux / u * cap, ay = -uy / u * cap;
        q.x += (q.vx + ax / 2) * DT; q.y += (q.vy + ay / 2) * DT;
        q.vx += ax; q.vy += ay; q.wx += 2.5 * ay / R; q.wy -= 2.5 * ax / R;
      } else { // rolling
        q.vx -= ux * 2 / 7; q.vy -= uy * 2 / 7;
        const s = sqrt(q.vx * q.vx + q.vy * q.vy), d = roll * G * DT;
        if (s <= d) { q.vx = q.vy = 0; } else { const f = 1 - d / s; q.x += q.vx * (1 + f) / 2 * DT; q.y += q.vy * (1 + f) / 2 * DT; q.vx *= f; q.vy *= f; }
        q.wx = -q.vy / R; q.wy = q.vx / R;
      }
      const z = K.spin * DT * (q.vx === 0 && q.vy === 0 ? 4 : 1); q.wz = q.wz > z ? q.wz - z : q.wz < -z ? q.wz + z : 0;
      if (q.vx === 0 && q.vy === 0 && q.wz === 0 && q.wx === 0 && q.wy === 0) q.mv = false;
    }
    balls(i, j) {
      const p = this.b[i], q = this.b[j]; let dx = q.x - p.x, dy = q.y - p.y, dz = q.z - p.z; const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 >= 4 * R * R) return false;
      const rx = q.vx - p.vx, ry = q.vy - p.vy, rz = q.vz - p.vz; let dot = dx * rx + dy * ry + dz * rz, back = 0;
      if (dot < 0) { // rewind to the exact moment of contact
        const v2 = rx * rx + ry * ry + rz * rz, disc = dot * dot - v2 * (d2 - 4 * R * R);
        back = (dot + sqrt(disc)) / v2; if (back > DT) back = DT; if (back < 0) back = 0;
        p.x -= p.vx * back; p.y -= p.vy * back; p.z -= p.vz * back; q.x -= q.vx * back; q.y -= q.vy * back; q.z -= q.vz * back;
        dx = q.x - p.x; dy = q.y - p.y; dz = q.z - p.z;
      }
      const d = sqrt(dx * dx + dy * dy + dz * dz), nx = dx / d, ny = dy / d, nz = dz / d;
      if (d < 2 * R) { const o = (2 * R - d) / 2 + 1e-9; p.x -= nx * o; p.y -= ny * o; q.x += nx * o; q.y += ny * o; if (nz > 1e-4 || nz < -1e-4) { p.z -= nz * o; q.z += nz * o; if (p.z < 0 && !p.off) p.z = 0; if (q.z < 0 && !q.off) q.z = 0; } }
      const vn = (p.vx - q.vx) * nx + (p.vy - q.vy) * ny + (p.vz - q.vz) * nz;
      if (vn <= 1e-7) return false;
      const e = vn < 0.02 ? 0 : E_BALL, J = (1 + e) * vn / 2; // per unit mass
      // slip of the two surfaces: (vp-vq) + R (wp+wq) x n, without the normal part
      const sx = p.wx + q.wx, sy = p.wy + q.wy, sz = p.wz + q.wz;
      const tvx = p.vx - q.vx - vn * nx + R * (sy * nz - sz * ny), tvy = p.vy - q.vy - vn * ny + R * (sz * nx - sx * nz), tvz = p.vz - q.vz - vn * nz + R * (sx * ny - sy * nx);
      const ts = sqrt(tvx * tvx + tvy * tvy + tvz * tvz);
      p.vx -= J * nx; p.vy -= J * ny; q.vx += J * nx; q.vy += J * ny;
      const high = p.z > 0.002 || q.z > 0.002; if (high) { p.vz -= J * nz; q.vz += J * nz; }
      if (ts > 1e-6) { // throw and spin transfer; slower contact grips more
        const mu = GRIP_BALL * (0.01 + 0.108 / (1 + 1.088 * ts + 0.592 * ts * ts)), f = Math.min(mu * J, ts / 7) / ts;
        const fx = -tvx * f, fy = -tvy * f, fz = -tvz * f, k = 2.5 / R;
        p.vx += fx; p.vy += fy; q.vx -= fx; q.vy -= fy; if (high) { p.vz += fz; q.vz -= fz; }
        const cx = k * (ny * fz - nz * fy), cy = k * (nz * fx - nx * fz), cz = k * (nx * fy - ny * fx);
        p.wx += cx; p.wy += cy; p.wz += cz; q.wx += cx; q.wy += cy; q.wz += cz;
      }
      p.mv = q.mv = true;
      if (back) { p.x += p.vx * back; p.y += p.vy * back; q.x += q.vx * back; q.y += q.vy * back; if (high) { p.z += p.vz * back; q.z += q.vz * back; } }
      if (this.first < 0 && (i === 0 || j === 0)) this.first = i === 0 ? j : i;
      if (vn > 0.03) this.ev.push({ k: 'ball', v: vn, t: this.t });
      return true;
    }
    room(q) { // a ball on the floor bounces off walls and the bar
      const w = (k, lo, hi) => { if (q[k] > hi) { q[k] = hi; if (q['v' + k] > 0) q['v' + k] *= -0.5; } else if (q[k] < lo) { q[k] = lo; if (q['v' + k] < 0) q['v' + k] *= -0.5; } };
      w('x', -ROOM_X - this.ox, ROOM_X - this.ox); w('y', -ROOM_Y, ROOM_Y); if (q.y > BAR_Y && abs(q.x + this.ox) < BAR_X) { q.y = BAR_Y; if (q.vy > 0) q.vy *= -0.5; }
    }
    rails(i) {
      const q = this.b[i];
      if (q.off) return this.room(q);
      if (abs(q.x) < L - R && abs(q.y) < W - R) return;
      // the nose sits a little above the centre of a ball on the cloth, and below one that is flying
      const c3 = (NOSE - q.z - R) / R; if (c3 < -0.98) return;
      const low = q.z < 0.002, cc = sqrt(1 - c3 * c3), reach = c3 > 0 ? R : R * cc;
      for (let s = 0; s < segs.length; s++) {
        const a = segs[s][0], b = segs[s][1], ex = b[0] - a[0], ey = b[1] - a[1];
        let u = ((q.x - a[0]) * ex + (q.y - a[1]) * ey) / (ex * ex + ey * ey); u = u < 0 ? 0 : u > 1 ? 1 : u;
        const dx = a[0] + ex * u - q.x, dy = a[1] + ey * u - q.y, d = sqrt(dx * dx + dy * dy);
        if (d >= reach || d < 1e-9) continue;
        const nx = dx / d, ny = dy / d; if (!low && q.x * nx + q.y * ny < 0) continue; // already over the top
        const cx = nx * cc, cy = ny * cc, cz = c3, vn = q.vx * cx + q.vy * cy + (low ? 0 : q.vz * cz);
        q.x -= nx * (reach - d); q.y -= ny * (reach - d); if (vn <= 0) continue;
        let e = this.k.rail - this.k.fade * vn; if (e < 0.6) e = 0.6;
        const J = (1 + e) * vn;
        let tx = q.vx + R * (q.wy * cz - q.wz * cy), ty = q.vy + R * (q.wz * cx - q.wx * cz), tz = (low ? 0 : q.vz) + R * (q.wx * cy - q.wy * cx);
        const tn = tx * cx + ty * cy + tz * cz; tx -= tn * cx; ty -= tn * cy; tz -= tn * cz;
        const ts = sqrt(tx * tx + ty * ty + tz * tz);
        q.vx -= J * cx; q.vy -= J * cy; if (!low) q.vz -= J * cz;
        if (ts > 1e-6) {
          const f = Math.min(this.k.grip * J, ts * 2 / 7) / ts, fx = -tx * f, fy = -ty * f, fz = -tz * f, k = 2.5 / R;
          q.vx += fx; q.vy += fy; if (!low) q.vz += fz;
          q.wx += k * (cy * fz - cz * fy); q.wy += k * (cz * fx - cx * fz); q.wz += k * (cx * fy - cy * fx);
        }
        if (this.first >= 0) this.railAfter = true;
        if (vn > 0.05) this.ev.push({ k: 'rail', v: vn, t: this.t });
      }
    }
    step() {
      const B = this.b, n = B.length; this.t += DT;
      for (let i = 0; i < n; i++) if (B[i].on && B[i].mv) this.move(B[i], i);
      for (let it = 0; it < 12; it++) {
        let hit = false;
        for (let i = 0; i < n; i++) { const p = B[i]; if (!p.on) continue;
          for (let j = i + 1; j < n; j++) { const q = B[j]; if (!q.on || !(p.mv || q.mv)) continue;
            const dx = q.x - p.x; if (dx > 2 * R || dx < -2 * R) continue;
            if (this.balls(i, j)) hit = true; } }
        if (!hit) break;
      }
      for (let i = 0; i < n; i++) { const q = B[i]; if (!q.on || !q.mv) continue;
        this.rails(i);
        if (q.off || q.z > 0.04 || (abs(q.x) < L - 0.06 && abs(q.y) < W - 0.02)) continue;
        let in_ = null;
        for (const h of pockets) { const dx = q.x - h.x, dy = q.y - h.y; if (dx * dx + dy * dy < h.r * h.r) { in_ = h; break; } }
        if (!in_ && q.z < 0.02 && (abs(q.x) > L + 0.08 || abs(q.y) > W + 0.08)) in_ = pockets.reduce((m, h) => (h.x - q.x) ** 2 + (h.y - q.y) ** 2 < (m.x - q.x) ** 2 + (m.y - q.y) ** 2 ? h : m);
        if (in_) { q.on = false; q.mv = false; q.hole = in_; this.potted.push(i); this.ev.push({ k: 'pot', v: sqrt(q.vx * q.vx + q.vy * q.vy), t: this.t, i }); }
      }
    }
    run(max = 40) { while (this.active && this.t < max) this.step(); return this; }
    pos() { return this.b.map(q => q.on && !q.off && q.z < 0.02 ? [+q.x.toFixed(5), +q.y.toFixed(5), 1] : [0, 0, 0]); }
    get left() { return this.b.map((q, i) => i).filter(i => this.b[i].on && (this.b[i].off || this.b[i].z >= 0.02)); } // balls that left the table
  }
  root.Pool = { PLACES, Sim, TABLES, table, R, L, W, DT, pockets, segs, cushions, FLOOR };
})(typeof window !== 'undefined' ? window : globalThis);
