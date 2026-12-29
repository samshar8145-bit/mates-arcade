// Shared helpers. Every game is a plain object in A.games with: init, step, bot, draw, hud.
window.A = { games: {}, order: [] };
A.config = Object.assign({ siteName: 'Mates Arcade', maxPlayers: 8, peerServer: {} }, window.ARCADE_CONFIG || {});
A.COL = [0xff4a2e, 0x2c8fe0, 0xffc42e, 0x2fb380, 0xb05ad6, 0xff86a8, 0xf3ead8, 0x23c7c7];
A.add = g => { A.games[g.id] = g; A.order.push(g.id); };
A.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
A.rnd = (a, b) => a + Math.random() * (b - a);
A.pick = a => a[Math.floor(Math.random() * a.length)];
A.mix = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
A.far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
A.turn = (a, b, k) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return a + d * k; };
A.say = (d, t) => { d.say = [((d.say && d.say[0]) || 0) + 1, t]; };
A.fx = (d, k) => { d.fx = [((d.fx && d.fx[0]) || 0) + 1, k]; };
A.none = { x: 0, z: 0, a: false, b: false, ta: false, tb: false };
A.toward = (p, q, m) => { const x = q.x - p.x, z = q.z - p.z, l = Math.hypot(x, z) || 1; m = m === undefined ? 1 : m; return Object.assign({}, A.none, { x: x / l * m, z: z / l * m }); };
A.nm = (S, i) => { const p = S.P.find(q => q.id === i); return p ? A.nameOf(p.n) : 'Someone'; };
// Walk with a little weight to it
A.walk = (p, i, speed, grip, dt) => {
  const l = Math.max(1, Math.hypot(i.x, i.z)), k = 1 - Math.exp(-grip * dt);
  p.vx += (i.x / l * speed - p.vx) * k; p.vz += (i.z / l * speed - p.vz) * k; p.x += p.vx * dt; p.z += p.vz * dt;
  if (Math.hypot(i.x, i.z) > 0.2) p.h = A.turn(p.h, Math.atan2(i.x, i.z), Math.min(1, dt * 12));
};
A.part = (a, b, r) => { const x = a.x - b.x, z = a.z - b.z, d = Math.hypot(x, z) || 0.01; if (d >= r) return null; const nx = x / d, nz = z / d, o = (r - d) / 2; a.x += nx * o; a.z += nz * o; b.x -= nx * o; b.z -= nz * o; return { nx, nz, rel: (a.vx - b.vx) * nx + (a.vz - b.vz) * nz }; };
// Tile maps drawn with text
A.map = (rows, s) => ({ rows, s, w: rows[0].length, h: rows.length });
A.cx = (m, c) => (c - m.w / 2 + 0.5) * m.s; A.cz = (m, r) => (r - m.h / 2 + 0.5) * m.s;
A.cell = (m, x, z) => [Math.floor(x / m.s + m.w / 2), Math.floor(z / m.s + m.h / 2)];
A.ch = (m, c, r) => (m.rows[r] && m.rows[r][c]) || '#';
A.find = (m, k) => { const o = []; m.rows.forEach((q, r) => { for (let c = 0; c < q.length; c++) if (k.includes(q[c])) o.push({ x: A.cx(m, c), z: A.cz(m, r), k: q[c] }); }); return o; };
A.walls = (m, p, rad, shut) => {
  const [c0, r0] = A.cell(m, p.x, p.z), H = m.s / 2; let hit = false;
  for (let r = r0 - 1; r <= r0 + 1; r++) for (let c = c0 - 1; c <= c0 + 1; c++) if (shut(A.ch(m, c, r))) {
    const X = A.cx(m, c), Z = A.cz(m, r), qx = A.clamp(p.x, X - H, X + H), qz = A.clamp(p.z, Z - H, Z + H), dx = p.x - qx, dz = p.z - qz, d = Math.hypot(dx, dz);
    if (d < rad) { hit = true; const nx = d ? dx / d : 1, nz = d ? dz / d : 0; p.x = qx + nx * rad; p.z = qz + nz * rad; const v = p.vx * nx + p.vz * nz; if (v < 0) { p.vx -= nx * v; p.vz -= nz * v; } }
  }
  return hit;
};
// Shortest route: returns the next spot to walk to
A.route = (m, from, to, shut) => {
  const [a, b] = A.cell(m, from.x, from.z), [c, d] = A.cell(m, to.x, to.z); if (a === c && b === d) return to;
  const seen = new Int32Array(m.w * m.h).fill(-1), q = [c + d * m.w]; seen[q[0]] = q[0];
  for (let i = 0; i < q.length; i++) { const x = q[i] % m.w, y = (q[i] / m.w) | 0; if (x === a && y === b) { const n = seen[q[i]]; return { x: A.cx(m, n % m.w), z: A.cz(m, (n / m.w) | 0) }; } for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + u, Y = y + v, k = X + Y * m.w; if (X >= 0 && Y >= 0 && X < m.w && Y < m.h && seen[k] < 0 && !shut(A.ch(m, X, Y))) { seen[k] = q[i]; q.push(k); } } }
  return null;
};
A.sees = (m, a, b, shut) => { const d = A.far(a, b), n = Math.ceil(d / 0.5); for (let i = 1; i < n; i++) { const [c, r] = A.cell(m, a.x + (b.x - a.x) * i / n, a.z + (b.z - a.z) * i / n); if (shut(A.ch(m, c, r))) return false; } return true; };
A.ADJ = ['Turbo', 'Sideways', 'Smoky', 'Sneaky', 'Rapid', 'Wobbly', 'Mighty', 'Cheeky', 'Dusty', 'Electric', 'Sleepy', 'Golden', 'Cosmic', 'Rowdy', 'Slippery', 'Grumpy', 'Lucky', 'Frosty', 'Spicy', 'Bouncy'];
A.NOUN = ['Wombat', 'Magpie', 'Goanna', 'Dingo', 'Quokka', 'Cassowary', 'Platypus', 'Bilby', 'Kookaburra', 'Emu', 'Taipan', 'Possum', 'Galah', 'Echidna', 'Wallaby', 'Yabby', 'Koala', 'Numbat', 'Cockatoo', 'Barramundi'];
// A name is two list numbers, plus an optional typed name (letters, numbers and a few symbols, 14 max)
A.cleanName = s => typeof s === 'string' ? s.normalize('NFC').replace(/[^\p{L}\p{M}\p{N} _.!-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14) : '';
A.nameOf = n => n[2] || A.ADJ[n[0]] + ' ' + A.NOUN[n[1]];
A.newName = () => [Math.floor(Math.random() * 20), Math.floor(Math.random() * 20)];
