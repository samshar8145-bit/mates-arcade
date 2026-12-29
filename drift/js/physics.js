// Car handling. heading h: forward = (sin h, cos h). Positive steer = left.
DM.T = { engine: 21, drag: 0.0075, roll: 0.16, gripTyre: 8.5, gripDrift: 2.05, yawGrip: 1.75, yawDrift: 2.55, boost: 17, brake: 34 };

DM.newCar = function (path, slot) {
  const d = -(7 + slot * 5.5), p = DM.at(path, d, slot % 2 ? -3.4 : 3.4);
  return { x: p.x, z: p.z, h: p.h, vx: 0, vz: 0, yaw: 0, steer: 0, drift: 0, slip: 0, speed: 0, idx: p.i, dist: d, side: 0,
    boost: 0.35, boosting: false, combo: 0, comboTime: 0, mult: 1, idle: 0, score: 0, banked: 0, hit: 0, wrong: 0, rough: false };
};
DM.gridSlot = DM.newCar;

DM.stepCar = function (c, inp, path, dt) {
  const T = DM.T;
  c.steer += (inp.steer - c.steer) * Math.min(1, dt * (Math.abs(inp.steer) > Math.abs(c.steer) ? 9 : 13));
  let fx = Math.sin(c.h), fz = Math.cos(c.h);
  let vf = c.vx * fx + c.vz * fz, vl = c.vx * fz - c.vz * fx;
  const v = Math.hypot(vf, vl), slip = v > 3 ? Math.atan2(vl, Math.abs(vf)) : 0, as = Math.abs(slip);

  // Getting sideways: tap drift while turning, hold it with the throttle.
  const kick = inp.drift && v > 9 && Math.abs(c.steer) > 0.15;
  const hold = as > 0.17 && v > 9 && (inp.gas > 0 || inp.drift);
  c.drift += ((kick ? 1 : hold ? Math.min(1, as * 3.2) : 0) - c.drift) * Math.min(1, dt * (kick ? 9 : hold ? 5 : 3.2));

  c.boosting = !!(inp.boost && c.boost > 0.01 && vf > 4);
  let acc = inp.gas * T.engine;
  if (c.boosting) { acc += T.boost; c.boost = Math.max(0, c.boost - dt * 0.42); }
  if (inp.brake > 0) acc -= vf > 0.5 ? T.brake * inp.brake : 9 * inp.brake;
  if (inp.drift) acc -= vf > 0 ? 5 : 0;
  c.rough = Math.abs(c.side) > DM.HALF + 0.6;
  acc -= vf * (T.roll + (c.rough ? 0.5 : 0)) + vf * Math.abs(vf) * T.drag;
  vf += acc * dt;
  if (vf < -9) vf = -9;

  const grip = T.gripTyre + (T.gripDrift - T.gripTyre) * c.drift;
  const nl = vl * Math.exp(-grip * dt);
  // Sliding turns some sideways speed back into forward speed so drifts keep flowing.
  const keep = Math.sqrt(Math.max(0, vf * vf + (vl * vl - nl * nl) * 0.8));
  if (vf > 0) vf = keep;
  vl = nl;

  const bite = Math.min(1, v / 9) * (vf < -0.5 ? -1 : 1) * (1 - Math.max(0, v - 38) * 0.008);
  const want = c.steer * (T.yawGrip + (T.yawDrift - T.yawGrip) * c.drift) * bite + (vf > 2 ? slip * (1.6 + (1 - c.drift) * 2 + (as > 0.95 ? 4 * (as - 0.95) : 0)) : 0);
  c.yaw += (want - c.yaw) * Math.min(1, dt * 9);
  c.h += c.yaw * dt;
  fx = Math.sin(c.h); fz = Math.cos(c.h);
  // Velocity keeps its world direction while the car body rotates underneath it.
  const h0 = c.h - c.yaw * dt, ox = Math.sin(h0), oz = Math.cos(h0);
  c.vx = ox * vf + oz * vl; c.vz = oz * vf - ox * vl;
  c.x += c.vx * dt; c.z += c.vz * dt;
  c.slip = slip; c.speed = Math.hypot(c.vx, c.vz);

  c.hit = DM.follow(c, path);
  DM.scoreDrift(c, dt);
};

// Track position + barriers. Returns impact speed if a wall was hit.
DM.follow = function (c, path) {
  const N = path.N; let best = 1e9, bi = c.idx;
  for (let k = -12; k <= 12; k++) {
    const i = (c.idx + k + N) % N, dx = c.x - path.x[i], dz = c.z - path.z[i], d = dx * dx + dz * dz;
    if (d < best) { best = d; bi = i; }
  }
  c.idx = bi;
  const tx = path.tx[bi], tz = path.tz[bi], dx = c.x - path.x[bi], dz = c.z - path.z[bi];
  const along = dx * tx + dz * tz; c.side = dx * tz - dz * tx;
  let nd = bi * path.step + along, delta = nd - (((c.dist % path.length) + path.length) % path.length);
  if (delta > path.length / 2) delta -= path.length; else if (delta < -path.length / 2) delta += path.length;
  c.dist += delta;
  let hit = 0; const lim = DM.WALL - 1.1;
  if (Math.abs(c.side) > lim) {
    const s = Math.sign(c.side), over = Math.abs(c.side) - lim, nx = tz * s, nz = -tx * s;
    c.x -= nx * over; c.z -= nz * over; c.side = s * lim;
    const vn = c.vx * nx + c.vz * nz;
    if (vn > 0) {
      hit = vn; c.vx -= nx * vn * 1.35; c.vz -= nz * vn * 1.35;
      const rub = Math.max(0.55, 1 - vn * 0.018); c.vx *= rub; c.vz *= rub;
      // nudge the nose back along the track
      const fwd = Math.atan2(tx, tz), e = DM.wrap(fwd - c.h);
      if (Math.abs(e) < 1.9) c.h += e * Math.min(0.3, vn * 0.025);
      c.drift *= 0.5;
    }
  }
  c.wrong = (Math.sin(c.h) * tx + Math.cos(c.h) * tz) < -0.4;
  return hit;
};

DM.scoreDrift = function (c, dt) {
  c.banked = 0;
  if (c.hit > 5) { c.lost = c.combo; c.combo = 0; c.comboTime = 0; c.mult = 1; return; }
  const as = Math.abs(c.slip), on = as > 0.24 && c.speed > 11 && !c.rough && !c.wrong;
  if (on) {
    c.idle = 0; c.comboTime += dt; c.mult = Math.min(5, 1 + Math.floor(c.comboTime / 1.6));
    c.combo += c.speed * Math.min(as, 1) * 9 * c.mult * dt;
    c.boost = Math.min(1, c.boost + dt * 0.24 * (0.6 + as));
  } else if (c.combo > 0) {
    c.idle += dt;
    if (c.idle > 0.9) { c.banked = Math.round(c.combo); c.score += c.banked; c.combo = 0; c.comboTime = 0; c.mult = 1; }
  }
};

// Computer drivers: aim at a point ahead, brake for tight bits, throw it sideways.
DM.botInput = function (c, path, bot) {
  const look = 9 + c.speed * 0.42, p = DM.at(path, c.dist + look, bot.line);
  const travel = c.speed > 5 ? Math.atan2(c.vx, c.vz) : c.h;
  const e = DM.wrap(Math.atan2(p.x - c.x, p.z - c.z) - (c.h * 0.55 + (c.h + DM.wrap(travel - c.h)) * 0.45));
  let tight = 0;
  for (let k = 4; k < 26; k += 3) tight = Math.max(tight, Math.abs(path.curve[(c.idx + k) % path.N]));
  const max = Math.min(48, Math.sqrt((26 + bot.skill * 14) / Math.max(tight, 0.004)));
  return { steer: Math.max(-1, Math.min(1, e * 2.6)), gas: c.speed < max ? 0.86 + bot.skill * 0.14 : 0, brake: c.speed > max + 5 ? 0.7 : 0,
    drift: Math.abs(e) > 0.3 && c.speed > 17 && Math.abs(c.slip) < 0.3, boost: c.boost > 0.6 && tight < 0.006 };
};

// Solid cars: push apart and swap a bit of speed. b can be a car we don't control.
DM.bump = function (a, b, both) {
  const dx = a.x - b.x, dz = a.z - b.z, d = Math.hypot(dx, dz), R = 2.7;
  if (d > R || d < 0.001) return 0;
  const nx = dx / d, nz = dz / d, o = R - d;
  a.x += nx * o * (both ? 0.5 : 1); a.z += nz * o * (both ? 0.5 : 1);
  if (both) { b.x -= nx * o * 0.5; b.z -= nz * o * 0.5; }
  const rel = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
  if (rel < 0) { a.vx -= nx * rel * 0.6; a.vz -= nz * rel * 0.6; if (both) { b.vx += nx * rel * 0.6; b.vz += nz * rel * 0.6; } }
  return Math.max(0, -rel);
};
