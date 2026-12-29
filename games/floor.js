A.add({ id: 'floor', name: 'The Floor Is Gone', blurb: 'Tiles vanish under your feet. Keep moving.', how: 'Move to run. Space to jump over gaps. There are 3 floors. Fall through the last one and you\'re out.', keys: ['Jump'],
  N: 11, T: 2,
  init(P) { const S = { st: {}, d: { wait: 3, t: 0, f: [0, 1, 2].map(() => Array(121).fill(9)), out: [], ps: P.map((p, k) => { const a = k / P.length * 6.283; return { i: p.id, x: Math.cos(a) * 7, z: Math.sin(a) * 7, y: 0, vx: 0, vz: 0, vy: 0, h: 0, l: 0, on: 1, g: 1 }; }) }, P }; return S; },
  tile(d, l, x, z) { const c = Math.floor(x / 2 + 5.5), r = Math.floor(z / 2 + 5.5); return c < 0 || r < 0 || c > 10 || r > 10 || !d.f[l] || d.f[l][c + r * 11] <= 0 ? -1 : c + r * 11; },
  step(S, I, dt) {
    const d = S.d; if (d.wait > 0) { d.wait -= dt; if (d.wait <= 0) { A.say(d, 'Run!'); A.fx(d, 'go'); } return; } d.t += dt;
    for (const f of d.f) for (let k = 0; k < 121; k++) if (f[k] > 0 && f[k] < 9) f[k] = f[k] - dt <= 0 ? 0 : f[k] - dt;
    for (const p of d.ps) { if (!p.on) continue; const i = I[p.i] || A.none; A.walk(p, i, 6.4, p.g ? 13 : 4, dt); if (i.ta && p.g) { p.vy = 9; p.g = 0; A.fx(d, 'jump'); }
      const was = p.y; p.vy -= 24 * dt; p.y += p.vy * dt; p.g = 0;
      for (let l = 0; l < 3; l++) { const Y = -l * 7; if (was >= Y - 0.01 && p.y <= Y) { const k = this.tile(d, l, p.x, p.z); if (k >= 0) { p.y = Y; p.vy = 0; p.g = 1; p.l = l; if (d.f[l][k] === 9) d.f[l][k] = 0.8; } } }
      if (p.y < -24) { p.on = 0; d.out.push(p.i); A.say(d, A.nm(S, p.i) + ' is out'); A.fx(d, 'fall'); } }
    const L = d.ps.filter(p => p.on); for (let a = 0; a < L.length; a++) for (let b = a + 1; b < L.length; b++) if (Math.abs(L[a].y - L[b].y) < 1.5) A.part(L[a], L[b], 1.1);
    if (L.length <= (S.P.length > 1 ? 1 : 0) && !d.end) { d.end = 2; if (L[0]) A.say(d, A.nm(S, L[0].i) + ' wins!'); }
    if (d.end) { d.end -= dt; if (d.end <= 0) { const o = d.out.concat(L.map(p => p.i)); S.over = S.P.map(p => ({ id: p.id, sc: o.indexOf(p.id), txt: o.indexOf(p.id) === o.length - 1 ? 'Last one standing' : '' })); } }
  },
  pack(d) { return Object.assign({}, d, { f: d.f.map(f => f.map(v => v === 9 ? 9 : v > 0 ? 5 : 0).join('')) }); }, // small over the network
  bot(S, b) { const d = S.d, p = d.ps.find(q => q.i === b.id); if (!p.on) return A.none; let best = null, bs = -1e9; for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283; let s = Math.cos(a - p.h) * 1.1 + Math.random() * 0.8; for (const q of [1.6, 3.4, 5.2]) { const t = this.tile(d, p.l, p.x + Math.sin(a) * q, p.z + Math.cos(a) * q); s += t < 0 ? (q < 2 ? -5 : -1.6) : d.f[p.l][t] === 9 ? 1.5 : -2; } if (s > bs) { bs = s; best = a; } } const i = Object.assign({}, A.none, { x: Math.sin(best), z: Math.cos(best) }); i.ta = this.tile(d, p.l, p.x + Math.sin(best) * 1.1, p.z + Math.cos(best) * 1.1) < 0 && Math.random() < 0.55; return i; },
  sky: [0x123a52, 0x59c2b5],
  draw(V, S, me) { const d = S.d, m = d.ps.find(p => p.i === me), y = m && m.on ? m.y : Math.max(-15, ...d.ps.filter(p => p.on).map(p => p.y)), cols = [0xffc42e, 0xff6f4e, 0x8f6be0];
    d.f.forEach((f, l) => { if (-l * 7 > y + 4) return; V.tiles('t' + l, 121, cols[l], (k, o) => { const v = +f[k]; o.on = v > 0; o.x = (k % 11 - 5) * 2; o.z = (Math.floor(k / 11) - 5) * 2; o.y = -l * 7 - 0.25 - (v < 9 ? 0.18 : 0); o.w = v < 9 ? 1.6 : 1.88; o.c = v < 9 ? 0xfff6e6 : (k % 2 ? cols[l] : null); }); });
    for (const p of d.ps) if (p.on) V.put('p' + p.i, () => V.mate(V.col(S, p.i)), p.x, p.y, p.z, p.h, p.g ? 1 : [0.92, 1.12, 0.92], V.name(S, p.i)); },
  cam(S, me) { const d = S.d; let p = d.ps.find(q => q.i === me); if (!p || !p.on) p = d.ps.find(q => q.on) || { x: 0, y: -14, z: 0 }; return [p.x * 0.6, Math.max(-14, p.y) + 14, p.z * 0.6 + 12.5, p.x * 0.6, Math.max(-14, p.y), p.z * 0.6]; },
  hud(S, me) { const d = S.d, p = d.ps.find(q => q.i === me); return { top: d.wait > 0 ? Math.ceil(d.wait) + '' : '', sub: p && p.on ? 'Floor ' + (3 - p.l) + ' of 3' : 'You\'re out, watch the rest!', list: S.P.map(q => [q, d.ps.find(k => k.i === q.id).on ? 'In' : 'Out']), a: 1 }; }
});
