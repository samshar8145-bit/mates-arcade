// Super Kick: 11 v 11 football. The host runs the match; everyone else sends their buttons.
(function () {
  const PW = 42, PH = 27, GH = 3.8, GY = 2.6, G = 18, FR = 0.55;
  const FORM = [[-0.96, 0], [-0.62, -0.66], [-0.7, -0.22], [-0.7, 0.22], [-0.62, 0.66], [-0.3, -0.42], [-0.38, 0], [-0.3, 0.42], [0.12, -0.64], [0.2, 0], [0.12, 0.64]];
  const TEAM = [['Reds', 0xe5402b, 0xfff6e6], ['Blues', 0x2c6fe0, 0xffd23c]], ACT = ['pass', 'lob', 'thr', 'shoot'], R = Math.random, cl = A.clamp, hyp = Math.hypot;
  const dir = (d, t) => (t ? -1 : 1) * (d.hf === 1 ? 1 : -1), gk = i => i % 11 === 0, D2 = (p, q) => hyp(p.x - q.x, p.z - q.z);
  A.add({ id: 'kick', name: 'Super Kick', blurb: '11 v 11 football with FC-style controls.', nobots: true, raw: true, mustwin: true, min: 1,
    howTouch: 'Stick to move, buttons to kick. Hold a kick longer for more power.',
    how: 'Arrows move, S pass, D shoot, W through ball, A lob or slide tackle, E sprint, Q switch player. Hold a kick longer for more power. Controllers work too. In a party, players are split between the two teams.',
    keys: ['', ''], tbtn: [['Shoot', 'KeyD'], ['Pass', 'KeyS'], ['Through', 'KeyW'], ['Lob / slide', 'KeyA'], ['Sprint', 'KeyE'], ['Switch', 'KeyQ']],
    help: [['Arrows', 'Move and aim'], ['S', 'Pass. Defending: tackle'], ['D', 'Shoot. Defending: tackle'], ['W', 'Through ball. Defending: keeper rushes out'], ['A', 'Lob or cross. Defending: slide tackle'], ['E', 'Sprint'], ['C + D', 'Finesse shot'], ['Q', 'Switch player'], ['F', 'Skill move'], ['Controller', 'Same buttons as FC']],
    init(P) {
      const S = { st: {}, d: { hf: 1, clk: 0, sc: [0, 0], ph: 'wait', t: 1.5, b: [0, 0.25, 0], pl: [], u: [], tm: {} }, P, U: {}, pl: [], b: { x: 0, y: 0.25, z: 0, vx: 0, vy: 0, vz: 0, own: -1, last: 0, lp: -1, to: -1, curl: 0 } };
      P.forEach((p, k) => { S.d.tm[p.id] = k % 2; S.U[p.id] = { t: k % 2, pi: (k % 2 ? 11 : 0) + [9, 8, 10, 6][k >> 1], n: null, ch: null, buf: null, sw: 0 }; });
      for (let i = 0; i < 22; i++) S.pl.push({ t: i < 11 ? 0 : 1, x: 0, z: 0, vx: 0, vz: 0, h: 0, kc: 0, cd: 0, st: 0, sl: 0, sk: 0, hold: 0, run: null, en: 1, dv: 0 });
      this.line(S); this.snap(S); A.say(S.d, 'Kick-off!'); S.kick = 0; return S;
    },
    line(S) { const d = S.d; S.pl.forEach((p, i) => { const f = FORM[i % 11], D = dir(d, p.t); p.x = D * Math.min(-1.5, (f[0] - 0.12) * PW * 0.85); p.z = f[1] * PH * 0.8 * D; p.vx = p.vz = 0; p.h = D > 0 ? Math.PI / 2 : -Math.PI / 2; p.st = p.sl = p.kc = p.hold = 0; p.run = null; }); Object.assign(S.b, { x: 0, y: 0.25, z: 0, vx: 0, vy: 0, vz: 0, own: -1, to: -1, curl: 0 }); },
    snap(S) { const d = S.d, b = S.b; d.b = [b.x, b.y, b.z]; d.pl = S.pl.map(p => [p.x, p.z, p.h, hyp(p.vx, p.vz), p.sl > 0 ? 1 : p.dv ? 2 * Math.sign(p.dv) : p.st > 0.25 ? 3 : 0]); d.own = b.own; d.u = Object.keys(S.U).map(k => { const u = S.U[k]; return [+k, u.pi, u.ch ? Math.min(1, u.ch.t / 0.85) : 0]; }); },
    // ---- set pieces ----
    set(S, k, t, x, z) {
      const d = S.d, b = S.b; let pi = -1, best = 1e9; if (k === 'Goal kick') pi = t * 11; else for (let j = 1; j < 11; j++) { const i = t * 11 + j, q = S.pl[i], s = D2(q, { x, z }) + (k === 'Kick-off' && j !== 9 ? 99 : 0) + (k === 'Penalty' && j < 8 ? 99 : 0); if (s < best) { best = s; pi = i; } }
      const p = S.pl[pi], D = dir(d, t); Object.assign(b, { x, y: 0.25, z, vx: 0, vy: 0, vz: 0, own: pi, last: t, to: -1, curl: 0 }); d.ph = 'set'; S.set = { k, t, pi, w: 0 }; p.sl = p.st = p.kc = 0; p.vx = p.vz = 0;
      p.h = k === 'Throw-in' ? (z > 0 ? Math.PI : 0) : k === 'Corner' ? Math.atan2(D * (PW - 9) - x, -z) : Math.atan2(D, 0); p.x = x - Math.sin(p.h) * 0.7; p.z = z - Math.cos(p.h) * 0.7;
      if (k === 'Penalty') S.pl.forEach((q, i) => { if (i !== pi && !gk(i)) { q.x = D * (PW - 17 - R() * 4); q.z = (i % 11 - 5) * 2.6; q.vx = q.vz = 0; } });
      if (k === 'Corner') S.pl.forEach((q, i) => { if (i !== pi && !gk(i) && i % 11 > 1) { const a = q.t === t; if (a ? i % 11 > 4 : true) { q.x = D * (PW - 4 - R() * 10); q.z = -Math.sign(z) * 2 + (R() - 0.5) * 15; q.vx = q.vz = 0; } } });
      for (const u in S.U) if (S.U[u].t === t && !gk(pi)) { this.take(S, S.U[u], pi); break; } if (k !== 'Kick-off') A.say(d, k);
    },
    take(S, u, pi) { if (Object.values(S.U).some(o => o !== u && o.pi === pi)) return; u.pi = pi; u.sw = 0.4; },
    kickBall(S, i, vx, vy, vz) { const b = S.b, p = S.pl[i]; Object.assign(b, { own: -1, vx, vy, vz, last: p.t, lp: i, to: -1, curl: 0, sv: 0 }); p.kc = 0.45; p.hold = 0; if (S.d.ph === 'set') { S.d.ph = 'play'; S.set = null; } A.fx(S.d, 'hit'); },
    pass(S, i, ax, az, pow, type) {
      const d = S.d, p = S.pl[i], b = S.b, l = hyp(ax, az); if (l < 0.2) { ax = Math.sin(p.h); az = Math.cos(p.h); } else { ax /= l; az /= l; } const want = 7 + pow * 32, D = dir(d, p.t); let bi = -1, bs = -1e9;
      for (let j = 0; j < 11; j++) { const k = p.t * 11 + j; if (k === i) continue; const q = S.pl[k], dx = q.x - b.x, dz = q.z - b.z, L = hyp(dx, dz) || 1, c = (dx * ax + dz * az) / L; if (L < 3 || c < 0.5) continue; let s = c * 34 - Math.abs(L - want) * 0.45 - (j ? 0 : 14); for (const o of S.pl) if (o.t !== p.t) { if (D2(o, q) < 2.4) s -= 4; const t = cl(((o.x - b.x) * dx + (o.z - b.z) * dz) / (L * L), 0, 1); if (type !== 'lob' && hyp(b.x + dx * t - o.x, b.z + dz * t - o.z) < 1.3) s -= 4; } if (s > bs) { bs = s; bi = k; } }
      let tx, tz; if (bi >= 0) { const q = S.pl[bi], L = D2(q, b); if (type === 'thr') { tx = q.x + D * (4 + L * 0.2); tz = q.z * 0.94; tx = cl(tx, 2 - PW, PW - 2); q.run = { x: tx, z: tz, t: 2.2 }; } else { tx = q.x + q.vx * 0.45; tz = q.z + q.vz * 0.45; } } else { tx = b.x + ax * want; tz = b.z + az * want; }
      const n = 0.35 + hyp(tx - b.x, tz - b.z) * 0.022; tx += (R() - 0.5) * n * 2; tz += (R() - 0.5) * n * 2; const dx = tx - b.x, dz = tz - b.z, L = hyp(dx, dz) || 1;
      if (type === 'lob') { const T = 0.85 + L / 30; this.kickBall(S, i, dx / T, G * T / 2, dz / T); } else { const v = Math.min(31, L * FR + (type === 'thr' ? 6 : 8)); this.kickBall(S, i, dx / L * v, 0, dz / L * v); }
      b.to = bi; if (bi >= 0 && !gk(bi)) for (const k in S.U) if (S.U[k].pi === i) this.take(S, S.U[k], bi);
    },
    shoot(S, i, pow, az, fin) {
      const d = S.d, p = S.pl[i], b = S.b, D = dir(d, p.t), gx = D * PW, L0 = hyp(gx - b.x, b.z); let tz = Math.abs(az) > 0.25 ? Math.sign(az) * GH * 0.76 : (R() < 0.5 ? -1 : 1) * GH * 0.4; let press = 0; for (const o of S.pl) if (o.t !== p.t && D2(o, p) < 2) press = 1;
      const n = (0.35 + L0 * 0.05 + pow * 0.7 + press * 0.6) * (fin ? 0.55 : 1); tz += (R() + R() - 1) * n; const v = (18 + pow * 15) * (fin ? 0.86 : 1), dx = gx - b.x, dz = tz - b.z, T = hyp(dx, dz) / v; let h = 0.35 + pow * 1.9 + (R() - 0.5) * n * 0.7; if (pow > 0.88) h += 0.9;
      const c = fin ? -Math.sign(tz - b.z * 0.2 || 1) * 9 : 0; this.kickBall(S, i, dx / T, (Math.max(0.1, h) - b.y + 0.5 * G * T * T) / T, dz / T - 0.5 * c * T); b.curl = c; b.shot = 1;
    },
    tackle(S, i, human) { const p = S.pl[i], b = S.b, o = S.pl[b.own]; if (p.cd > 0 || p.st > 0) return; p.cd = 0.75; if (!o || o.t === p.t || gk(b.own) || S.d.ph !== 'play') return; if (hyp(p.x - b.x, p.z - b.z) < 1.75 && !(o.sk > 0) && R() < (human ? 0.78 : Object.values(S.U).some(u => u.pi === b.own) ? 0.42 : 0.17)) { o.st = 0.45; o.kc = 0.5; b.own = i; b.last = p.t; b.lp = i; A.fx(S.d, 'bump'); } else if (hyp(p.x - o.x, p.z - o.z) < 2.4) p.st = 0.28; },
    slide(S, i) { const p = S.pl[i]; if (p.cd > 0 || p.st > 0) return; p.cd = 1.5; p.sl = 0.6; p.hb = 0; p.vx = Math.sin(p.h) * 11; p.vz = Math.cos(p.h) * 11; A.fx(S.d, 'dash'); },
    // ---- one tick ----
    step(S, I, dt) {
      const d = S.d, b = S.b; for (const p of S.P) if (p.bot) delete S.U[p.id];
      if (d.ph === 'wait') { d.t -= dt; if (d.t <= 0) this.set(S, 'Kick-off', S.kick, 0, 0); this.snap(S); return; }
      if (d.ph === 'goal' || d.ph === 'half' || d.ph === 'end') { d.t -= dt; if (d.ph === 'goal') { this.fly(S, dt); if (Math.abs(b.x) > PW + 1.8) { b.x = Math.sign(b.x) * (PW + 1.8); b.vx *= -0.2; } if (Math.abs(b.z) > GH) b.z = Math.sign(b.z) * GH; const sc = S.pl[S.scorer]; S.pl.forEach((p, i) => { if (sc && p.t === sc.t && !gk(i) && i !== S.scorer) this.go(p, sc.x + (i % 5 - 2), sc.z + (i % 3 - 1), 6.5, dt); else if (i === S.scorer) this.go(p, Math.sign(b.x) * (PW - 5), (p.z > 0 ? 1 : -1) * (PH - 5), 6.5, dt); else { p.vx *= 0.9; p.vz *= 0.9; } }); }
        if (d.t <= 0) { if (d.ph === 'end') { const w = d.sc[0] - d.sc[1]; S.over = S.P.map(p => { const t = d.tm[p.id], s = Math.sign(t ? -w : w); return { id: p.id, sc: s, txt: TEAM[t][0] + ' ' + d.sc[t] + '-' + d.sc[1 - t] }; }); return; } if (d.ph === 'half') { d.hf = 2; S.kick = 1; A.say(d, 'Second half'); } this.line(S); d.ph = 'wait'; d.t = 1.1; } this.snap(S); return; }
      if (d.ph === 'play') { d.clk += dt; if ((d.hf === 1 && d.clk >= 120) || d.clk >= 240) { if (b.y < 3 || d.clk > (d.hf === 1 ? 124 : 244)) { d.ph = d.hf === 1 ? 'half' : 'end'; d.t = 2.8; if (d.hf === 1) d.clk = 120; A.say(d, d.hf === 1 ? 'Half time' : 'Full time'); A.fx(d, 'go'); this.snap(S); return; } } }
      if (d.ph === 'out') { d.t -= dt; this.fly(S, dt); if (d.t <= 0) { const o = S.nx; this.set(S, o[0], o[1], o[2], o[3]); } }
      const near = [0, 1].map(t => S.pl.map((p, i) => i).filter(i => S.pl[i].t === t && !gk(i)).sort((x, y) => this.reach(S, x) - this.reach(S, y))), ctl = {}; for (const k in S.U) ctl[S.U[k].pi] = S.U[k];
      for (const k in S.U) this.human(S, S.U[k], (I[k] || {}).m, dt, near);
      const own = b.own >= 0 ? S.pl[b.own] : null;
      S.pl.forEach((p, i) => {
        for (const k of ['kc', 'cd', 'st', 'sk']) p[k] = Math.max(0, p[k] - dt); if (p.run && (p.run.t -= dt) <= 0) p.run = null; p.en = Math.min(1, p.en + dt * 0.05);
        if (p.sl > 0) { p.sl -= dt; p.vx *= Math.exp(-1.4 * dt); p.vz *= Math.exp(-1.4 * dt); p.x += p.vx * dt; p.z += p.vz * dt; if (p.sl <= 0) p.st = 0.4; this.slideHit(S, i); return; }
        if (S.set && S.set.pi === i) { p.vx = p.vz = 0; if (!ctl[i]) { S.set.w += dt; if (S.set.w > 1.5) this.setKick(S, i); } return; }
        if (p.st > 0) { p.vx *= Math.exp(-7 * dt); p.vz *= Math.exp(-7 * dt); p.x += p.vx * dt; p.z += p.vz * dt; return; }
        if (gk(i)) this.keeper(S, i, dt); else if (!ctl[i]) this.ai(S, i, dt, near, own);
        if (d.ph === 'set' && S.set && p.t !== S.set.t) { const D = D2(p, b), m = S.set.k === 'Penalty' && gk(i) ? 0 : 6.5; if (D < m) { p.x += (p.x - b.x) / (D || 1) * (m - D) * dt * 6; p.z += (p.z - b.z) / (D || 1) * (m - D) * dt * 6; } }
        p.x = cl(p.x, -PW - 1.5, PW + 1.5); p.z = cl(p.z, -PH - 1.5, PH + 1.5);
      });
      for (let a = 0; a < 22; a++) for (let c = a + 1; c < 22; c++) { const p = S.pl[a], q = S.pl[c]; if (Math.abs(p.x - q.x) < 0.9 && !p.sl && !q.sl) A.part(p, q, 0.85); }
      this.ball(S, dt); this.snap(S);
    },
    reach(S, i) { const b = S.b, p = S.pl[i], t = b.own >= 0 ? 0 : Math.min(0.9, hyp(b.x - p.x, b.z - p.z) / 14); return hyp(p.x - b.x - b.vx * t * (b.own < 0), p.z - b.z - b.vz * t * (b.own < 0)) + (p.st > 0 ? 3 : 0); },
    go(p, x, z, sp, dt) { const dx = x - p.x, dz = z - p.z, L = hyp(dx, dz), v = L < 0.35 ? 0 : Math.min(sp, L * 2.4), k = 1 - Math.exp(-7 * dt); p.vx += (dx / (L || 1) * v - p.vx) * k; p.vz += (dz / (L || 1) * v - p.vz) * k; p.x += p.vx * dt; p.z += p.vz * dt; if (hyp(p.vx, p.vz) > 0.8) p.h = A.turn(p.h, Math.atan2(p.vx, p.vz), Math.min(1, dt * 10)); },
    human(S, u, m, dt, near) {
      const d = S.d, b = S.b, p = S.pl[u.pi]; u.sw = Math.max(0, u.sw - dt); if (!m) return; let mx = cl(m[0], -1, 1), mz = cl(m[1], -1, 1); const l = hyp(mx, mz); if (l > 1) { mx /= l; mz /= l; } const H = m[2] | 0, c = m.slice(3, 9), tap = u.n ? c.map((v, k) => v !== u.n[k]) : c.map(() => false); u.n = c;
      const mineBall = b.own === u.pi, foe = b.own >= 0 && S.pl[b.own].t !== u.t, free = Object.values(S.U).filter(o => o !== u).map(o => o.pi);
      ACT.forEach((a, k) => { if (!tap[k]) return; if (foe && !S.set) { if (a === 'lob') this.slide(S, u.pi); else if (a === 'thr') S.rush = [u.t, 1.4]; else this.tackle(S, u.pi, true); } else { u.ch = { a, k, t: 0 }; u.buf = null; } });
      if (u.ch) { u.ch.t += dt; if (!(H & (1 << u.ch.k)) || u.ch.t >= 0.85) { u.buf = { a: u.ch.a, p: cl(u.ch.t / 0.85, 0.12, 1), t: 0.7 }; u.ch = null; } } if (foe) { u.ch = u.buf = null; }
      if (u.buf) { u.buf.t -= dt; const f = u.buf; if (mineBall) { u.buf = null; const thr = S.set && S.set.k === 'Throw-in'; if (f.a === 'shoot' && !thr) this.shoot(S, u.pi, f.p, mz, H & 32); else this.pass(S, u.pi, mx, mz, thr ? f.p * 0.5 : f.p, thr || f.a === 'lob' ? 'lob' : f.a); return; } else if (b.own < 0 && f.a === 'shoot' && b.y > 0.7 && b.y < 2.7 && hyp(b.x - p.x, b.z - p.z) < 1.7 && !p.kc) { u.buf = null; this.shoot(S, u.pi, f.p * 0.6, mz, 0); A.say(d, b.y > 1.3 ? 'Header!' : 'Volley!'); return; } else if (f.t <= 0) u.buf = null; }
      if (tap[4] && !mineBall && !S.set) { const o = near[u.t].filter(i => i !== u.pi && !free.includes(i)); if (o.length) { u.pi = o[0]; u.sw = 1.2; } return; }
      if (tap[5] && mineBall && !p.cd) { p.cd = 1.1; p.sk = 0.4; const s = mz || mx ? Math.sign(Math.cos(p.h) * mx - Math.sin(p.h) * mz) || 1 : 1; p.h += s * 0.9; p.vx = Math.sin(p.h) * 10; p.vz = Math.cos(p.h) * 10; A.fx(d, 'dash'); }
      if (!u.sw && foe && u.pi !== near[u.t][0] && D2(p, b) > 13 && !free.includes(near[u.t][0])) { u.pi = near[u.t][0]; u.sw = 1; }
      if (S.set && S.set.pi === u.pi) { if (l > 0.3) { p.h = A.turn(p.h, Math.atan2(mx, mz), dt * 5); const o = S.set.k === 'Penalty' ? 0 : 0.7; if (o) { p.x = b.x - Math.sin(p.h) * o; p.z = b.z - Math.cos(p.h) * o; } } S.set.w += dt; if (S.set.w > 9) this.setKick(S, u.pi); return; }
      if (p.st > 0 || p.sl > 0) return; const run = (H & 16) && l > 0.3 && p.en > 0.06; if (run) p.en = Math.max(0, p.en - dt * 0.13); const sp = (run ? 8.7 : H & 64 ? 4 : 6.1) * (mineBall ? 0.89 : 1), k = 1 - Math.exp(-(p.sk ? 2 : mineBall ? 8 : 10) * dt); p.vx += (mx * sp - p.vx) * k; p.vz += (mz * sp - p.vz) * k; p.x += p.vx * dt; p.z += p.vz * dt; if (l > 0.2) p.h = A.turn(p.h, Math.atan2(mx, mz), Math.min(1, dt * (run ? 8 : 12)));
      // with no buttons pressed, help the receiver meet the ball
      if (l < 0.2 && b.own < 0 && b.to === u.pi) { const q = this.meet(S, p); this.go(p, q[0], q[1], 7, dt); }
    },
    meet(S, p) { const b = S.b; let x = b.x, z = b.z, vx = b.vx, vz = b.vz; for (let t = 0; t < 1.8; t += 0.1) { if (hyp(p.x - x, p.z - z) < 7 * t + 0.6) break; x += vx * 0.1; z += vz * 0.1; if (b.y < 0.6) { vx *= 0.947; vz *= 0.947; } } return [cl(x, -PW, PW), cl(z, -PH, PH)]; },
    ai(S, i, dt, near, own) {
      const d = S.d, b = S.b, p = S.pl[i], D = dir(d, p.t), j = i % 11, gx = D * PW, team = own ? own.t : S.pl[b.to] && b.to >= 0 ? S.pl[b.to].t : -1, solo = Object.keys(S.U).some(k => S.U[k].t === p.t), fast = solo ? 8 : 8.3;
      if (b.own === i) {
        let no = 9, ox = 0, oz = 0; for (const o of S.pl) if (o.t !== p.t) { const L = D2(o, p); if (L < no) { no = L; ox = o.x; oz = o.z; } } const dg = hyp(gx - p.x, p.z); p.th = (p.th || 0.35) - dt;
        if (p.th <= 0) { p.th = 0.25 + R() * 0.2; if (dg < 24 && Math.abs(p.z) < 14 && R() < (dg < 14 ? 0.9 : 0.5)) return this.shoot(S, i, 0.25 + R() * 0.45, R() < 0.5 ? -1 : 1, R() < 0.3); if (Math.abs(p.z) > 15 && D * p.x > PW - 14 && R() < 0.6) return this.pass(S, i, D * 0.3, -Math.sign(p.z), 0.6, 'lob'); if ((no < 2.6 && R() < 0.62) || R() < 0.1) { const a = R() < 0.72 ? 1 : -0.3; return this.pass(S, i, D * a, (R() - 0.5) * 1.8, R() * 0.6, R() < 0.24 && a > 0 ? 'thr' : R() < 0.12 ? 'lob' : 'pass'); } }
        let tx = gx - p.x, tz = -p.z * (dg < 26 ? 0.9 : 0.25); const L = hyp(tx, tz); tx /= L; tz /= L; if (no < 4) { const s = Math.sign((p.z - oz) || R() - 0.5); tz += s * 0.8; if ((ox - p.x) * D < 0) tx += D * 0.4; } if (Math.abs(p.z) > PH - 3) tz = -Math.sign(p.z) * 0.5; return this.go(p, p.x + tx * 6, p.z + tz * 6, no < 5 ? 7.1 : 6.4, dt);
      }
      if (b.own < 0 && d.ph === 'play' && (b.to === i || near[p.t][0] === i || (near[p.t][1] === i && b.to < 0))) { const q = this.meet(S, p); return this.go(p, q[0], q[1], fast + 0.4, dt); }
      if (p.run) return this.go(p, p.run.x, p.run.z, 8.2, dt);
      const press = near[p.t].filter(k => !Object.values(S.U).some(u => u.pi === k)); if (own && team !== p.t && d.ph === 'play' && !gk(b.own) && press[0] === i) { const gd = -D * PW, k = D2(p, b) < 3 ? 0.3 : 1.2, L = hyp(gd - b.x, b.z) || 1; this.go(p, b.x + (gd - b.x) / L * k, b.z - b.z / L * k, fast, dt); if (hyp(p.x - b.x, p.z - b.z) < 1.7 && R() < dt * 6) this.tackle(S, i, false); return; }
      if (own && team !== p.t && d.ph === 'play' && !gk(b.own) && press[1] === i && dir(d, p.t) * b.x < 12) { const gd = -D * PW, L = hyp(gd - b.x, b.z) || 1; return this.go(p, b.x + (gd - b.x) / L * 3.4, b.z - b.z / L * 3.4, fast, dt); }
      const f = FORM[j], up = team === p.t ? 8 : team < 0 ? 1 : -5; let x = D * (f[0] * PW * 0.72 + up) + b.x * 0.5, z = f[1] * PH * (team === p.t ? 0.88 : 0.66) + b.z * 0.26; if (team === p.t && j > 7) x += D * Math.max(0, Math.sin(d.clk * 0.8 + i * 2)) * 7; x = cl(x, 5 - PW, PW - 5); z = cl(z, 2 - PH, PH - 2);
      if (team === 1 - p.t && j < 5) { let m = null, bd = 7; for (const o of S.pl) if (o.t !== p.t) { const L = hyp(o.x - x, o.z - z); if (L < bd) { bd = L; m = o; } } if (m) { x = m.x - D * 1.6; z = m.z * 0.94; } } const L = hyp(x - p.x, z - p.z); this.go(p, x, z, L > 9 ? fast : L > 3 ? 6 : 4, dt);
    },
    keeper(S, i, dt) {
      const d = S.d, b = S.b, p = S.pl[i], D = dir(d, p.t), g = -D * PW; if (b.own === i) { p.hold += dt; p.dv = 0; p.vx = p.vz = 0; p.h = A.turn(p.h, D > 0 ? Math.PI / 2 : -Math.PI / 2, dt * 6); if (p.hold > 1.3) this.pass(S, i, D, (R() - 0.5) * 1.6, 0.2 + R() * 0.6, R() < 0.45 ? 'lob' : 'pass'); return; }
      const t = b.own < 0 && b.vx * -D > 6 ? (g - b.x) / b.vx : -1; if (t > 0 && t < 1.3) { const z = b.z + b.vz * t + 0.5 * b.curl * t * t; if (Math.abs(z) < GH + 1.6) { const s = z - p.z, v = Math.abs(s) > 0.9 ? 7.6 : 5.4; p.dv = Math.abs(s) > 0.9 && t < 0.55 ? s : 0; p.z += cl(s, -v * dt, v * dt); p.x += (g + D * 0.9 - p.x) * Math.min(1, dt * 4); p.vx = 0; p.vz = 0; p.h = Math.atan2(b.x - p.x, b.z - p.z); return; } }
      p.dv = 0; if (S.rush && S.rush[0] === p.t) { S.rush[1] -= dt; if (S.rush[1] <= 0) S.rush = null; return this.go(p, b.x, b.z, 7.8, dt); } const L = hyp(b.x - g, b.z); if (b.own < 0 && L < 12 && hyp(b.vx, b.vz) < 13 && b.y < 2 && !S.set) return this.go(p, b.x, b.z, 7.4, dt); const out = cl(L * 0.13, 0.7, 4.4); this.go(p, g + (b.x - g) / (L || 1) * out, b.z / (L || 1) * out * 1.15, 5.4, dt); p.h = Math.atan2(b.x - p.x, b.z - p.z);
    },
    setKick(S, i) { const k = S.set.k, p = S.pl[i], D = dir(S.d, p.t), dg = hyp(D * PW - S.b.x, S.b.z); if (k === 'Penalty') this.shoot(S, i, 0.4 + R() * 0.3, R() < 0.5 ? -1 : 1, 0); else if (k === 'Corner') this.pass(S, i, D * -0.2, -Math.sign(S.b.z), 0.75, 'lob'); else if (k === 'Free kick' && dg < 24) this.shoot(S, i, 0.5, R() < 0.5 ? -1 : 1, 1); else if (k === 'Goal kick') this.pass(S, i, D, (R() - 0.5) * 1.4, 0.5 + R() * 0.5, 'lob'); else if (k === 'Throw-in') this.pass(S, i, D * 0.5, -Math.sign(S.b.z), 0.15, 'lob'); else this.pass(S, i, k === 'Kick-off' ? -D : D, (R() - 0.5), 0.2, 'pass'); },
    slideHit(S, i) { const p = S.pl[i], b = S.b, d = S.d; if (d.ph !== 'play' || p.hb) return; const o = b.own >= 0 ? S.pl[b.own] : null; if (hyp(p.x - b.x, p.z - b.z) < 1.35 && b.y < 1 && (!o || (o.t !== p.t && !gk(b.own)))) { p.hb = 1; if (o) { o.st = 0.8; o.kc = 0.9; } const vx = p.vx * 0.9 + (R() - 0.5) * 5, vz = p.vz * 0.9 + (R() - 0.5) * 5; Object.assign(b, { own: -1, vx, vz, vy: 1.5, last: p.t, lp: i, to: -1, curl: 0 }); A.fx(d, 'bump'); return; }
      for (const q of S.pl) if (q.t !== p.t && D2(p, q) < 0.95 && !q.sl) { p.hb = 1; q.st = 1.1; p.st = 1; A.fx(d, 'go'); const D = dir(d, q.t), pen = D * q.x > PW - 13 && Math.abs(q.z) < 15; d.ph = 'out'; d.t = 1.4; b.own = -1; b.vx = b.vz = b.vy = 0; S.nx = pen ? ['Penalty', q.t, D * (PW - 9), 0] : ['Free kick', q.t, cl(q.x, 2 - PW, PW - 2), cl(q.z, 2 - PH, PH - 2)]; A.say(d, 'Foul!'); return; } },
    fly(S, dt) { const b = S.b; b.vz += b.curl * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.y > 0.26 || b.vy > 0) b.vy -= G * dt; if (b.y <= 0.25) { b.y = 0.25; if (b.vy < -2) { b.vy *= -0.52; b.vx *= 0.8; b.vz *= 0.8; b.curl = 0; } else b.vy = 0; } if (b.y < 0.3) { const f = Math.exp(-FR * dt); b.vx *= f; b.vz *= f; } },
    ball(S, dt) {
      const d = S.d, b = S.b; if (d.ph === 'out') return; if (S.set) return;
      if (b.own >= 0) { const p = S.pl[b.own], v = hyp(p.vx, p.vz), o = gk(b.own) ? 0.55 : 0.75 + v * 0.05, k = Math.min(1, dt * 16); b.x += (p.x + Math.sin(p.h) * o - b.x) * k; b.z += (p.z + Math.cos(p.h) * o - b.z) * k; b.y = gk(b.own) ? 1.1 : 0.25; b.vx = p.vx; b.vz = p.vz; b.vy = 0; }
      else {
        const ox = b.x; this.fly(S, dt); if (Math.abs(b.x) >= PW && Math.abs(ox) < PW && b.y < GY + 0.15 && (Math.abs(Math.abs(b.z) - GH) < 0.17 || (Math.abs(b.y - GY) < 0.15 && Math.abs(b.z) < GH))) { b.x = Math.sign(b.x) * (PW - 0.1); b.vx *= -0.55; A.say(d, 'Off the post!'); A.fx(d, 'bump'); }
        let bi = -1, bd = 9; S.pl.forEach((p, i) => { if (p.kc || p.st > 0.1 || p.sl > 0) return; const L = hyp(p.x - b.x, p.z - b.z), v = hyp(b.vx, b.vz); if (gk(i)) { if (L < (p.dv ? 1.65 : 1.2) && b.y < 2.5 && Math.abs(p.x) > PW - 15 && b.sv !== i + 1) { const hard = Math.max(0, v - 17) * 0.035 + (p.dv ? 0.12 : 0); if (v < 9 || R() > 0.1 + hard) { if (v < 22 || R() < 0.4) { bi = i; bd = -1; } else { b.sv = 1; const D = dir(d, p.t); b.vx = D * (4 + R() * 6); b.vz = Math.sign(b.z || 1) * (5 + R() * 6); b.vy = 3; b.last = p.t; b.curl = 0; p.kc = 0.5; A.say(d, 'What a save!'); A.fx(d, 'pop'); } } else b.sv = i + 1; } return; } if (b.y > 1.5) return; const r = v > 24 ? 0.65 : 1.05; if (L < r && L < bd && (v < 25 || i === b.to || R() < 0.25)) { bd = L; bi = i; } });
        if (bi >= 0) { const p = S.pl[bi], was = b.last; if (gk(bi) && hyp(b.vx, b.vz) > 14) { A.say(d, 'Saved!'); A.fx(d, 'pop'); } Object.assign(b, { own: bi, last: p.t, lp: bi, to: -1, curl: 0, shot: 0 }); p.th = 0.35; p.hold = 0; p.run = null; if (!gk(bi)) for (const k in S.U) if (S.U[k].t === p.t && S.U[k].pi !== bi && !Object.values(S.U).some(o => o.pi === bi)) { const u = S.U[k], team = Object.values(S.U).filter(o => o.t === p.t); if (team.length < 2 || u === team.sort((x, y) => D2(S.pl[x.pi], b) - D2(S.pl[y.pi], b))[0]) { this.take(S, u, bi); break; } } }
      }
      if (Math.abs(b.x) > PW) { const s = Math.sign(b.x), def = dir(d, 0) * -s > 0 ? 0 : 1; if (Math.abs(b.z) < GH && b.y < GY && b.own < 0) { const t = 1 - def; d.sc[t]++; d.ph = 'goal'; d.t = 3.2; S.kick = def; S.scorer = b.lp >= 0 && S.pl[b.lp].t === t ? b.lp : t * 11 + 9; const u = Object.keys(S.U).find(k => S.U[k].pi === S.scorer); A.say(d, 'GOAL! ' + (u !== undefined ? A.nm(S, +u) : TEAM[t][0])); A.fx(d, 'win'); b.vx *= 0.3; b.vz *= 0.4; return; } if (!(b.own >= 0 && gk(b.own))) { this.out(S, b.last === def ? ['Corner', 1 - def, s * (PW - 0.4), Math.sign(b.z || 1) * (PH - 0.4)] : ['Goal kick', def, s * (PW - 5), Math.sign(b.z || 1) * 4]); } else b.x = s * PW; }
      else if (Math.abs(b.z) > PH) this.out(S, ['Throw-in', 1 - b.last, cl(b.x, 1 - PW, PW - 1), Math.sign(b.z) * (PH - 0.1)]);
    },
    out(S, n) { S.d.ph = 'out'; S.d.t = 0.8; S.nx = n; S.b.own = -1; S.b.to = -1; S.b.curl = 0; },
    // ---- this player's buttons ----
    local(S, me, dt, K) {
      const L = S.loc = S.loc || { c: [0, 0, 0, 0, 0, 0] }, h = K.h, p = K.ax, map = { KeyS: 0, G0: 0, KeyA: 1, G2: 1, KeyW: 2, G3: 2, KeyD: 3, G1: 3, KeyQ: 4, G4: 4, KeyF: 5, G10: 5, G11: 5 }; for (const q of K.q) if (map[q] !== undefined) L.c[map[q]]++;
      const x = (h.ArrowRight ? 1 : 0) - (h.ArrowLeft ? 1 : 0) + K.sx + p[0], z = (h.ArrowDown ? 1 : 0) - (h.ArrowUp ? 1 : 0) + K.sz + p[1], b = (...a) => a.some(k => h[k]);
      return [cl(x, -1, 1), cl(z, -1, 1), (b('KeyS', 'G0') ? 1 : 0) | (b('KeyA', 'G2') ? 2 : 0) | (b('KeyW', 'G3') ? 4 : 0) | (b('KeyD', 'G1') ? 8 : 0) | (b('KeyE', 'ShiftLeft', 'ShiftRight', 'G7') ? 16 : 0) | (b('KeyC', 'G5') ? 32 : 0) | (b('KeyZ', 'G6') ? 64 : 0), ...L.c];
    },
    sky: [0x3a86c8, 0xcfe9f2], fov: () => 34,
    draw(V, S, me, dt) {
      const d = S.d; V.put('pitch', () => {
        const g = V.group(V.at(V.box(150, 0.4, 110, 0x4b8f4f), 0, -0.24, 0)), L = (w, dd, x, z) => g.add(V.at(V.box(w, 0.02, dd, 0xf4f7f0), x, 0.02, z)); for (let k = 0; k < 14; k++) g.add(V.at(V.box(6, 0.02, PH * 2 + 4, k % 2 ? 0x4fa556 : 0x59b360), -39 + k * 6, 0, 0));
        L(PW * 2, 0.14, 0, PH); L(PW * 2, 0.14, 0, -PH); for (const s of [1, -1]) { L(0.14, PH * 2, s * PW, 0); L(0.14, 30, s * (PW - 13), 0); L(13, 0.14, s * (PW - 6.5), 15); L(13, 0.14, s * (PW - 6.5), -15); L(0.14, 14, s * (PW - 5), 0); L(5, 0.14, s * (PW - 2.5), 7); L(5, 0.14, s * (PW - 2.5), -7); L(0.4, 0.4, s * (PW - 9), 0);
          for (const z of [GH, -GH]) { g.add(V.at(V.cyl(0.09, GY, 0xffffff, 8), s * PW, GY / 2, z), V.at(V.box(1.9, 0.06, 0.06, 0xe8eef2), s * (PW + 0.95), GY, z), V.at(V.box(0.06, GY, 0.06, 0xe8eef2), s * (PW + 1.9), GY / 2, z)); } g.add(V.at(V.box(0.16, 0.16, GH * 2, 0xffffff), s * PW, GY, 0)); g.add(V.at(V.net(GH * 2, GY), s * (PW + 1.9), GY / 2, 0, 1)); const top = V.net(GH * 2, 1.9); top.rotation.set(-Math.PI / 2, 0, Math.PI / 2); g.add(V.at(top, s * (PW + 0.95), GY, 0)); }
        L(0.14, PH * 2, 0, 0); const c = V.ring(7, 0xf4f7f0, 0.98); g.add(V.at(c, 0, 0.03, 0));
        const seat = [], cc = [0xe5402b, 0x2c6fe0, 0xfff6e6, 0xffc42e, 0x2b3a4a, 0x57b56a], by = cc.map(() => []); for (let r = 0; r < 9; r++) { const y = 0.8 + r * 1.15, o = r * 1.5; seat.push([0, y - 0.6, -PH - 7 - o, 110, 1.2, 1.6]); for (let k = 0; k < 92; k++) if (R() < 0.8) by[Math.floor(R() * 6)].push([(k - 45.5) * 1.16, y + 0.55, -PH - 7 - o]); for (const s of [1, -1]) { seat.push([s * (PW + 9 + o), y - 0.6, -2, 1.6, 1.2, 62]); for (let k = 0; k < 52; k++) if (R() < 0.8) by[Math.floor(R() * 6)].push([s * (PW + 9 + o), y + 0.55, (k - 27) * 1.16]); } } seat.forEach(q => g.add(V.at(V.box(q[3], q[4], q[5], 0x56646f), q[0], q[1], q[2]))); by.forEach((l, k) => g.add(V.many(V.boxG(0.55, 0.95, 0.5), cc[k], l)));
        ['MATES ARCADE', 'SUPER KICK', 'BRING YOUR MATES', 'SUPER KICK', 'MATES ARCADE'].forEach((t, k) => g.add(V.at(V.board(t, 17, 1.1, k % 2 ? '#ffd23c' : '#ff4a2e'), (k - 2) * 17.6, 0.6, -PH - 3))); return g; }, 0, 0, 0);
      const T = S.T = (S.T || 0) + dt; d.pl.forEach((p, i) => { const t = i < 11 ? 0 : 1, k = gk(i), o = V.put('f' + i, () => V.person(k ? (t ? 0x8a4fd0 : 0x2fb380) : TEAM[t][1], k ? 0x20242c : TEAM[t][2], [0xf1c49a, 0xc98a5a, 0x8a5a3a, 0xe0a878][i * 7 % 4], [0x2a1c14, 0x5a3a20, 0xd8a850, 0x14100e][i * 5 % 4]), p[0], p[4] === 1 ? 0.12 : 0, p[1], p[2]); const b = o.userData.body; b.rotation.x = p[4] === 1 ? -1.15 : p[4] === 3 ? 0.35 : p[3] * 0.022; b.rotation.z = Math.abs(p[4]) === 2 ? -Math.sign(p[4]) * 1.15 * Math.sign(Math.sin(p[2]) || 1) : 0; V.run(o, T * (5 + p[3] * 1.05) + i, Math.min(1, p[3] / 6)); });
      const b = d.b; V.put('ball', () => V.football(), b[0], b[1], b[2], T * 3); V.put('bs', () => V.blob(0.45), b[0], 0.045, b[2]);
      for (const [id, pi, pw] of d.u) { const p = d.pl[pi]; if (!p) continue; const mine = id === me, c = mine ? 0xffd23c : V.col(S, id); V.put('u' + id, () => V.group(V.cone(0.38, 0.6, c, 4, true)), p[0], 2.75, p[1], 0, 1, null, true); V.put('r' + id, () => V.ring(0.85, c), p[0], 0.05, p[1], 0, 1, null, true); if (!mine) V.put('n' + id, () => new THREE.Group(), p[0], 0, p[1], 0, 1, V.name(S, id, 3.6), true); if (mine && pw > 0) V.bar('pw', p[0], 3.5, p[1], pw, pw > 0.88 ? 0xff4a2e : 0x3ecf7a); }
    },
    cam(S) { const b = S.d.b, x = cl(b[0] * 0.92, -30, 30); return [x, 21, cl(b[2], -20, 20) * 0.45 + 37, x, 0, cl(b[2], -20, 20) * 0.6 - 1]; },
    hud(S, me) { const d = S.d, t = d.tm[me], m = Math.min(90, Math.floor(d.clk / 240 * 90)); return { top: d.sc[0] + ' - ' + d.sc[1], sub: 'Reds v Blues  ' + m + '\'' + (t === undefined ? '' : '  You\'re ' + TEAM[t][0]), list: S.P.length > 1 ? S.P.map(p => [p, TEAM[d.tm[p.id]][0]]) : [], a: 1 }; },
    title(r, m) { return !m ? 'Full time' : m.sc > 0 ? 'You won!' : m.sc < 0 ? 'You lost' : 'It\'s a draw'; }
  });
})();
