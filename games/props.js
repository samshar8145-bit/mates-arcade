A.add({ id: 'props', name: 'Prop Hunt', blurb: 'Half of you hide as furniture. Half of you hunt.', how: 'Hiders: move, then press Space to copy the nearest object. Stay still! Seekers: press Space to whack things. Hitting real furniture stuns you.', keys: ['Copy / whack'], min: 2,
  KINDS: 6, W: 19, H: 13,
  init(P) { const S = { st: { pr: [] }, d: { pt: P.map(() => 0), rnd: 0 }, P }; let t = 0; while (S.st.pr.length < 46 && t++ < 2000) { const q = { x: A.rnd(-17.5, 17.5), z: A.rnd(-11.5, 11.5), k: Math.floor(Math.random() * 6), h: A.rnd(0, 6.28) }; if (Math.hypot(q.x, q.z) > 3 && S.st.pr.every(o => A.far(o, q) > 2.5)) S.st.pr.push(q); } S.order = A.mix(P.map(p => p.id)); this.round(S); return S; },
  round(S) { const d = S.d, n = S.P.length, s = Math.max(1, Math.floor(n / 3)); d.rnd++; d.of = Math.min(4, Math.ceil(n / s)); d.hide = 10; d.t = 60; d.end = 0; d.ping = 0; S.mem = {}; const seek = []; for (let k = 0; k < s; k++) seek.push(S.order[((d.rnd - 1) * s + k) % n]);
    d.ps = S.P.map(p => { const k = seek.includes(p.id); return { i: p.id, s: k ? 1 : 0, x: A.rnd(-2, 2), z: A.rnd(-2, 2), vx: 0, vz: 0, h: 0, k: Math.floor(Math.random() * 6), on: 1, st: 0, cd: 0, sw: 0 }; }); A.say(d, 'Hide!'); },
  step(S, I, dt) {
    const d = S.d; if (d.end) { d.end -= dt; if (d.end <= 0) { if (d.rnd >= S.d.of) S.over = S.P.map((p, k) => ({ id: p.id, sc: d.pt[k], txt: d.pt[k] + ' points' })); else this.round(S); } return; }
    if (d.hide > 0) { d.hide -= dt; if (d.hide <= 0) { A.say(d, 'Seekers are out!'); A.fx(d, 'go'); } } else { const b = d.t; d.t -= dt; if (Math.floor(b / 15) !== Math.floor(d.t / 15) && d.t > 1) { d.ping = 1.6; A.fx(d, 'ping'); A.say(d, 'Hiders squeaked!'); d.pg = d.ps.filter(p => !p.s).map(p => [p.x + A.rnd(-2, 2), p.z + A.rnd(-2, 2)]); } }
    d.ping = Math.max(0, d.ping - dt);
    for (const p of d.ps) {
      const i = I[p.i] || A.none; p.cd = Math.max(0, p.cd - dt); p.sw = Math.max(0, p.sw - dt); p.st = Math.max(0, p.st - dt); if (p.s && (d.hide > 0 || p.st > 0)) { p.vx = p.vz = 0; continue; }
      A.walk(p, i, p.s ? 6.6 : 5, 12, dt); p.x = A.clamp(p.x, 1 - this.W, this.W - 1); p.z = A.clamp(p.z, 1 - this.H, this.H - 1);
      for (const q of S.st.pr) { const D = A.far(p, q); if (D < 1.45) { const k = (1.45 - D) / (D || 1); p.x += (p.x - q.x) * k; p.z += (p.z - q.z) * k; } }
      if (!i.ta || p.cd) continue;
      if (!p.s) { p.cd = 0.3; const q = S.st.pr.slice().sort((a, b) => A.far(p, a) - A.far(p, b))[0]; p.k = q.k === p.k ? (p.k + 1) % 6 : q.k; A.fx(d, 'pop'); }
      else { p.cd = 0.55; p.sw = 0.25; const f = q => { const D = A.far(p, q); return D < 2.7 && (D < 1.2 || ((q.x - p.x) * Math.sin(p.h) + (q.z - p.z) * Math.cos(p.h)) / D > 0.45); }, h = d.ps.find(q => !q.s && f(q)); if (h) { h.s = 1; h.st = 1; d.pt[S.P.findIndex(q => q.id === p.i)] += 3; A.say(d, 'Found ' + A.nm(S, h.i) + '!'); A.fx(d, 'win'); } else if (S.st.pr.some(f)) { p.st = 1.4; A.fx(d, 'bump'); } else A.fx(d, 'dash'); }
    }
    const left = d.ps.filter(p => !p.s); if (!left.length || d.t <= 0) { d.end = 3; left.forEach(p => { d.pt[S.P.findIndex(q => q.id === p.i)] += 4; }); A.say(d, left.length ? 'Hiders survive!' : 'All found!'); }
  },
  bot(S, b, dt) { const d = S.d, p = d.ps.find(q => q.i === b.id), m = S.mem[b.id] = S.mem[b.id] || { w: 0 }; m.w -= dt;
    if (!p.s) { if (!m.g) { m.q = A.pick(S.st.pr); const a = A.rnd(0, 6.28); m.g = { x: A.clamp(m.q.x + Math.cos(a) * 1.8, -17, 17), z: A.clamp(m.q.z + Math.sin(a) * 1.8, -11, 11) }; m.life = 7; } m.life -= dt; if (A.far(p, m.g) > 0.5 && m.life > 0) return A.toward(p, m.g); if (!m.set) { m.set = 1; return Object.assign({}, A.none, { ta: true }); } if (d.hide <= 0 && m.w <= 0) { m.w = A.rnd(4, 9); m.tw = 0.15; m.dx = A.rnd(-1, 1); } m.tw = (m.tw || 0) - dt; return m.tw > 0 ? Object.assign({}, A.none, { x: m.dx }) : A.none; }
    if (d.hide > 0) return A.none; if (!m.s || m.w <= 0) { const h = d.ps.filter(q => !q.s); m.s = Math.random() < 0.3 && h.length ? A.pick(h) : A.pick(S.st.pr); m.w = 6; } if (A.far(p, m.s) > 1.9) return A.toward(p, m.s, 0.8); const real = !m.s.i && m.s.i !== 0, i = A.toward(p, m.s, 0.05); i.x *= 5; i.z *= 5; if (!real || Math.random() < 0.012) { i.ta = !p.cd; m.w = Math.min(m.w, 0.3); } else m.w -= dt * 4; return i; },
  sky: [0xf2dcb8, 0xf2dcb8],
  draw(V, S, me) {
    const d = S.d, mine = d.ps.find(p => p.i === me), W = this.W, H = this.H;
    V.put('room', () => { const g = V.group(V.at(V.box(W * 2, 0.4, H * 2, 0xc98e5a), 0, -0.2, 0)); for (let k = -W + 1; k < W; k += 2) g.add(V.at(V.box(0.05, 0.02, H * 2, 0xa9713f), k, 0.01, 0)); g.add(V.at(V.box(W * 2 + 1, 4, 0.5, 0x3f7f7a), 0, 2, -H - 0.2), V.at(V.box(0.5, 4, H * 2, 0x35706b), -W - 0.2, 2, 0), V.at(V.box(0.5, 4, H * 2, 0x35706b), W + 0.2, 2, 0), V.at(V.box(W * 2 + 1, 0.6, 0.4, 0x35706b), 0, 0.1, H + 0.2), V.at(V.cyl(5, 0.03, 0xd8543c, 30), 0, 0.02, 0), V.at(V.cyl(4.2, 0.03, 0xf4dfb6, 30), 0, 0.04, 0)); for (const x of [-11, 0, 11]) g.add(V.at(V.box(4, 2, 0.1, 0xbfe6ee), x, 2.5, -H + 0.1)); return g; }, 0, 0, 0);
    S.st.pr.forEach((q, k) => V.put('q' + k, () => V.prop(q.k), q.x, 0, q.z, q.h));
    for (const p of d.ps) if (p.s) V.put('s' + p.i, () => V.mate(V.col(S, p.i), 'hunter'), p.x, 0, p.z, p.h + (p.sw ? 0.9 : 0), p.st > 0 ? [1.15, 0.7, 1.15] : 1, V.name(S, p.i)); else { V.put('h' + p.i + '_' + p.k, () => V.prop(p.k), p.x, 0, p.z, p.h); if (p.i === me || (mine && !mine.s)) V.put('m' + p.i, () => V.cone(0.35, 0.7, V.col(S, p.i), 4, true), p.x, 3.2, p.z, d.t * 2); }
    if (d.ping > 0 && d.pg) d.pg.forEach((g, k) => V.put('g' + k, () => V.ring(1, 0xff4a2e), g[0], 0.1, g[1], 0, 1 + (1.6 - d.ping) * 2.4));
  },
  cam(S, me) { const p = S.d.ps.find(q => q.i === me) || { x: 0, z: 0 }; return [p.x * 0.6, 17, p.z * 0.5 + 15, p.x * 0.6, 0, p.z * 0.5 - 0.5]; },
  hud(S, me) { const d = S.d, p = d.ps.find(q => q.i === me), left = d.ps.filter(q => !q.s).length; return { dark: p && p.s && d.hide > 0 ? 'You\'re a seeker. No peeking!' : '', top: Math.ceil(d.hide > 0 ? d.hide : Math.max(0, d.t)) + '', sub: (p && p.s ? 'Seeker' : 'Hiding') + '. ' + left + ' still hidden. Round ' + d.rnd + ' of ' + d.of, list: S.P.map((q, j) => [q, d.pt[j]]), a: 1 }; }
});
