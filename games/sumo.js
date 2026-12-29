A.add({ id: 'sumo', name: 'Sumo Smash', blurb: 'Bump everyone off the shrinking platform.', how: 'Move to drive. Space to charge. Last one on the platform wins the round. First to 3 wins.', keys: ['Charge'],
  init(P) { const S = { st: {}, d: { pt: P.map(() => 0), rnd: 0 }, P }; this.round(S); return S; },
  round(S) { const n = S.P.length, o = A.rnd(0, 6.28), d = S.d; d.rnd++; d.R = 15; d.wait = 3; d.end = 0; d.ps = S.P.map((p, k) => { const a = o + k / n * 6.283; return { i: p.id, x: Math.cos(a) * 9, z: Math.sin(a) * 9, y: 0, vx: 0, vz: 0, vy: 0, h: Math.atan2(-Math.cos(a), -Math.sin(a)), cd: 0, on: 1, ds: 0 }; }); A.say(d, 'Round ' + d.rnd); },
  step(S, I, dt) {
    const d = S.d; if (d.wait > 0) { d.wait -= dt; if (d.wait <= 0) { A.say(d, 'Bump!'); A.fx(d, 'go'); } return; }
    d.R = Math.max(3.2, d.R - dt * 0.27);
    for (const p of d.ps) {
      if (p.on !== 1) { if (p.on === 2) { p.vy -= 25 * dt; p.y += p.vy * dt; p.x += p.vx * dt; p.z += p.vz * dt; if (p.y < -14) p.on = 0; } continue; }
      const i = I[p.i] || A.none, l = Math.max(1, Math.hypot(i.x, i.z)); p.cd = Math.max(0, p.cd - dt); p.ds = Math.max(0, p.ds - dt);
      p.vx += i.x / l * 21 * dt; p.vz += i.z / l * 21 * dt; const f = Math.exp(-1.7 * dt); p.vx *= f; p.vz *= f;
      if (Math.hypot(i.x, i.z) > 0.2) p.h = A.turn(p.h, Math.atan2(i.x, i.z), Math.min(1, dt * 9));
      if (i.ta && !p.cd) { p.cd = 1.8; p.ds = 0.35; p.vx += Math.sin(p.h) * 12; p.vz += Math.cos(p.h) * 12; A.fx(d, 'dash'); }
      p.x += p.vx * dt; p.z += p.vz * dt; if (Math.hypot(p.x, p.z) > d.R + 0.3) { p.on = 2; p.vy = 0; A.fx(d, 'fall'); }
    }
    const L = d.ps.filter(p => p.on === 1);
    for (let a = 0; a < L.length; a++) for (let b = a + 1; b < L.length; b++) { const h = A.part(L[a], L[b], 2.3); if (h && h.rel < 0) { const j = -h.rel * 0.95 + 1.2, ka = L[b].ds ? 1.35 : L[a].ds ? 0.45 : 1, kb = L[a].ds ? 1.35 : L[b].ds ? 0.45 : 1; L[a].vx += h.nx * j * ka; L[a].vz += h.nz * j * ka; L[b].vx -= h.nx * j * kb; L[b].vz -= h.nz * j * kb; if (j > 3) A.fx(d, 'bump'); } }
    if (L.length <= 1 && !d.end) { d.end = 2.4; const w = L[0]; if (w) { d.pt[S.P.findIndex(p => p.id === w.i)]++; A.say(d, A.nm(S, w.i) + ' wins it!'); } else A.say(d, 'Nobody left!'); }
    if (d.end) { d.end -= dt; if (d.end <= 0) { if (Math.max(...d.pt) >= 3 || d.rnd >= 8) S.over = S.P.map((p, k) => ({ id: p.id, sc: d.pt[k], txt: d.pt[k] + (d.pt[k] === 1 ? ' round' : ' rounds') })); else this.round(S); } }
  },
  bot(S, b) { const d = S.d, p = d.ps.find(q => q.i === b.id); if (!p || p.on !== 1) return A.none; const r = Math.hypot(p.x, p.z), out = r + Math.max(0, (p.x * p.vx + p.z * p.vz) / (r || 1)) * 0.5; if (out > d.R - 2) return A.toward(p, { x: 0, z: 0 }); const t = d.ps.filter(q => q.on === 1 && q !== p).sort((x, y) => A.far(p, x) - A.far(p, y))[0]; if (!t) return A.toward(p, { x: 0, z: 0 }, 0.5); const i = A.toward(p, t, 0.8); i.ta = A.far(p, t) < 5 && Math.abs(A.turn(0, Math.atan2(i.x, i.z) - p.h, 1)) < 0.35 && Math.random() < 0.03; return i; },
  sky: [0x2a2150, 0xf08a6a],
  draw(V, S) {
    const d = S.d; V.put('disc', () => V.group(V.cyl(1, 1, 0xf2e3c2, 40), V.at(V.cyl(0.985, 0.02, 0xd9573d, 40), 0, 0.51, 0), V.at(V.cyl(0.9, 0.02, 0xf2e3c2, 40), 0, 0.53, 0), V.at(V.cyl(0.24, 0.02, 0xd9573d, 40), 0, 0.55, 0), V.at(V.cone(0.7, 5, 0x6b4a7a, 9, true), 0, -3, 0)), 0, -0.55, 0, 0, [d.R, 1, d.R]);
    for (let k = 0; k < 9; k++) V.put('isle' + k, () => V.group(V.cyl(1, 0.3, 0x7bb58a, 8), V.at(V.cone(0.9, 2, 0x6b4a7a, 7, true), 0, -1.1, 0)), Math.cos(k * 2.4) * (30 + k * 4), -16 - (k % 4) * 5, Math.sin(k * 2.4) * (30 + k * 3), k, 3 + k % 3 * 2);
    for (const p of d.ps) if (p.on) V.put('p' + p.i, () => V.dodgem(V.col(S, p.i)), p.x, p.y, p.z, p.h, 1, V.name(S, p.i));
  },
  cam(S) { const r = Math.max(9, S.d.R); return [0, r * 1.45 + 4, r * 1.35 + 5, 0, 0, 0.5]; },
  hud(S, me) { const d = S.d, k = d.ps.findIndex(p => p.i === me), p = d.ps[k]; return { top: d.wait > 0 ? Math.ceil(d.wait) + '' : '', sub: 'Round ' + d.rnd + (p && p.on !== 1 && !d.end ? '. You\'re out, watch the rest!' : ''), list: S.P.map((q, j) => [q, d.pt[j]]) , a: p ? 1 - p.cd / 1.8 : 1 }; }
});
