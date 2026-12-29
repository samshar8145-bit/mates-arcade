// Builds everything you see: track, scenery, cars, smoke and skid marks.
DM.BODIES = ['Coupe', 'Hatch', 'Ute'];
DM.PAINTS = [
  { name: 'Signal', hex: 0xff4a2e, cost: 0 }, { name: 'Bone', hex: 0xf3ead8, cost: 0 }, { name: 'Lagoon', hex: 0x1fa7a0, cost: 0 }, { name: 'Cobalt', hex: 0x2c5be0, cost: 0 },
  { name: 'Wattle', hex: 0xffc42e, cost: 40 }, { name: 'Gum leaf', hex: 0x5f8f5a, cost: 40 }, { name: 'Grape', hex: 0x7d3fb0, cost: 80 }, { name: 'Galah', hex: 0xff86a8, cost: 80 },
  { name: 'Midnight', hex: 0x1b2430, cost: 150 }, { name: 'Lime', hex: 0xb4e83a, cost: 150 }
];
DM.SMOKES = [
  { name: 'White', hex: 0xf4f4f4, cost: 0 }, { name: 'Charcoal', hex: 0x555b62, cost: 0 }, { name: 'Pink', hex: 0xff8fc0, cost: 60 },
  { name: 'Mint', hex: 0x86f0c8, cost: 60 }, { name: 'Orange', hex: 0xff9a45, cost: 120 }, { name: 'Electric', hex: 0x58b7ff, cost: 120 }
];

(function () {
  const V = THREE;
  const lam = (color, o) => new V.MeshLambertMaterial(Object.assign({ color }, o || {}));
  const rng = seed => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

  function ribbon(path, a, b, ya, yb, colour, mat, from, to) {
    const pos = [], col = [], idx = [], c = new V.Color(), n = path.N, s = from || 0, e = to === undefined ? n : to;
    for (let i = s; i < e; i++) {
      const j = (i + 1) % n, k = pos.length / 3, q = i % n;
      const p = (m, o, y) => pos.push(path.x[m] + path.tz[m] * o, y, path.z[m] - path.tx[m] * o);
      p(q, a, ya); p(q, b, yb); p(j, a, ya); p(j, b, yb);
      c.set(colour(q)); for (let t = 0; t < 4; t++) col.push(c.r, c.g, c.b);
      idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
    }
    const g = new V.BufferGeometry();
    g.setAttribute('position', new V.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new V.Float32BufferAttribute(col, 3));
    g.setIndex(idx); g.computeVertexNormals();
    return new V.Mesh(g, mat);
  }

  function canvasTex(w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new V.CanvasTexture(c); t.colorSpace = V.SRGBColorSpace; return t;
  }

  DM.buildWorld = function (track) {
    const path = DM.buildPath(track), g = new V.Group(), r = rng(track.id.length * 977 + 13);
    const flat = new V.MeshBasicMaterial({ vertexColors: true, side: V.DoubleSide }), vlam = new V.MeshLambertMaterial({ vertexColors: true, side: V.DoubleSide });
    g.add(new V.HemisphereLight(track.amb, track.ground, track.ambI));
    const sun = new V.DirectionalLight(track.sun, track.sunI); sun.position.set(-60, 90, 40); g.add(sun);

    // sky dome with a soft gradient
    const sg = new V.SphereGeometry(900, 24, 12), sc = [], top = new V.Color(track.sky), hor = new V.Color(track.fog), tmp = new V.Color(), sp = sg.attributes.position;
    if (track.id === 'ridge') top.set(0x6d5a8c);
    if (track.id === 'docks') top.set(0x0b1626);
    for (let i = 0; i < sp.count; i++) { tmp.copy(hor).lerp(top, Math.max(0, Math.min(1, sp.getY(i) / 520))); sc.push(tmp.r, tmp.g, tmp.b); }
    sg.setAttribute('color', new V.Float32BufferAttribute(sc, 3));
    const sky = new V.Mesh(sg, new V.MeshBasicMaterial({ vertexColors: true, side: V.BackSide, fog: false, depthWrite: false })); sky.renderOrder = -2; g.add(sky);
    if (track.id !== 'pass') {
      const orb = new V.Mesh(new V.CircleGeometry(track.id === 'ridge' ? 62 : 26, 40), new V.MeshBasicMaterial({ color: track.id === 'ridge' ? 0xffefc4 : 0xe6eefc, fog: false }));
      orb.position.set(-420, track.id === 'ridge' ? 95 : 330, 640); orb.lookAt(0, 0, 0); g.add(orb);
    }

    const ground = new V.Mesh(new V.PlaneGeometry(2400, 2400), lam(track.ground)); ground.rotation.x = -Math.PI / 2; ground.position.y = -0.08; g.add(ground);
    const H = DM.HALF, W = DM.WALL, road = new V.Color(track.road), alt = road.clone().multiplyScalar(0.94);
    g.add(ribbon(path, H, -H, 0, 0, i => (i >> 3) % 2 ? road : alt, vlam));
    const kerbA = new V.Color(track.wall2), kerbB = new V.Color(0xf6f3ea);
    g.add(ribbon(path, H + 0.9, H, 0.03, 0.03, i => (i >> 1) % 2 ? kerbA : kerbB, vlam));
    g.add(ribbon(path, -H, -H - 0.9, 0.03, 0.03, i => (i >> 1) % 2 ? kerbA : kerbB, vlam));
    // dashed centre line
    const dash = new V.Color(track.line);
    for (let i = 6; i < path.N - 4; i += 7) g.add(ribbon(path, 0.13, -0.13, 0.02, 0.02, () => dash, flat, i, i + 2));
    // barriers with a painted band
    const w1 = new V.Color(track.wall), w2 = new V.Color(track.wall2);
    for (const s of [1, -1]) {
      g.add(ribbon(path, s * W, s * W, 0, 1.05, i => (i >> 2) % 6 === 0 ? w2 : w1, vlam));
      g.add(ribbon(path, s * W, s * (W + 0.5), 1.05, 1.05, i => (i >> 2) % 6 === 0 ? w2 : w1, vlam));
    }

    // start line and gantry
    const s0 = DM.at(path, 0, 0), start = new V.Group(); start.position.set(s0.x, 0, s0.z); start.rotation.y = s0.h;
    const chk = canvasTex(256, 32, c => { for (let x = 0; x < 16; x++) for (let y = 0; y < 2; y++) { c.fillStyle = (x + y) % 2 ? '#14181c' : '#f4f1e8'; c.fillRect(x * 16, y * 16, 16, 16); } });
    const line = new V.Mesh(new V.PlaneGeometry(H * 2, 2), new V.MeshBasicMaterial({ map: chk })); line.rotation.x = -Math.PI / 2; line.position.y = 0.04; start.add(line);
    const post = lam(0x2b343c); for (const s of [1, -1]) { const m = new V.Mesh(new V.BoxGeometry(0.6, 7.4, 0.6), post); m.position.set(s * 10.6, 3.7, 0); start.add(m); }
    const ban = canvasTex(1024, 96, (c, w, h) => { c.fillStyle = '#ff4a2e'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff6e6'; c.font = 'italic 800 76px "Barlow Condensed", Arial Narrow, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(DM.config.siteName.toUpperCase() + '   ' + track.name.toUpperCase(), w / 2, h / 2 + 5); });
    const bm = new V.MeshBasicMaterial({ map: ban }), dk = new V.MeshBasicMaterial({ color: 0x2b343c });
    const sign = new V.Mesh(new V.BoxGeometry(21.8, 2, 0.5), [dk, dk, dk, dk, bm, bm]); sign.position.y = 7.2; start.add(sign); g.add(start);

    // corner arrows on the outside barrier
    const arrow = canvasTex(128, 64, (c, w, h) => { c.fillStyle = '#15191d'; c.fillRect(0, 0, w, h); c.strokeStyle = '#ffd23c'; c.lineWidth = 13; for (const x of [22, 72]) { c.beginPath(); c.moveTo(x, 8); c.lineTo(x + 28, 32); c.lineTo(x, 56); c.stroke(); } });
    const am = new V.MeshBasicMaterial({ map: arrow }), ag = new V.PlaneGeometry(4.4, 2.2);
    for (let i = 0, last = -99; i < path.N; i++) {
      const k = path.curve[(i + 4) % path.N]; if (Math.abs(k) < 0.026 || i - last < 6) continue; last = i;
      const s = k > 0 ? -1 : 1, p = DM.at(path, i * path.step, s * (W + 0.35)), m = new V.Mesh(ag, am);
      m.position.set(p.x, 2.2, p.z); m.rotation.y = p.h + Math.PI + (s > 0 ? 0.6 : -0.6); if (k > 0) m.scale.x = 1;
      // arrows point the way the road turns, seen by an approaching driver
      if (k > 0) { m.scale.x = -1; } m.material.side = V.DoubleSide; g.add(m);
    }

    scenery(track, path, g, r);
    g.userData.path = path;
    return g;
  };

  // Scatter things in the open space, always clear of the road
  function scatter(path, r, count, clear, spread, fn) {
    let made = 0, tries = 0; const placed = [];
    while (made < count && tries++ < count * 30) {
      const i = Math.floor(r() * path.N), side = (r() < 0.5 ? -1 : 1) * (W0 + clear + Math.pow(r(), 1.6) * spread), p = DM.at(path, i * path.step, side);
      let ok = true;
      for (let k = 0; k < path.N && ok; k += 3) if (Math.hypot(path.x[k] - p.x, path.z[k] - p.z) < W0 + clear - 1) ok = false;
      for (const q of placed) if (Math.hypot(q[0] - p.x, q[1] - p.z) < clear * 1.15) { ok = false; break; }
      if (ok) { placed.push([p.x, p.z]); fn(p, made++); }
    }
    return made;
  }
  const W0 = DM.WALL;
  function inst(g, geo, mat, list) {
    const m = new V.InstancedMesh(geo, mat, list.length), o = new V.Object3D(), c = new V.Color();
    list.forEach((e, i) => { o.position.set(e.x, e.y, e.z); o.rotation.set(e.rx || 0, e.ry || 0, 0); o.scale.set(e.sx || e.s || 1, e.sy || e.s || 1, e.sz || e.s || 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); if (e.c !== undefined) m.setColorAt(i, c.set(e.c)); });
    m.frustumCulled = false; g.add(m); return m;
  }
  function scenery(track, path, g, r) {
    const pick = a => a[Math.floor(r() * a.length)], A = [], B = [], C = [], D = [];
    if (track.props === 'docks') {
      const cols = [0xc9472f, 0x2f7f86, 0xd99a2b, 0x3b5f9e, 0x8b9aa3, 0x4d7a4e];
      scatter(path, r, 110, 8, 70, p => { const h = 1 + Math.floor(r() * 3), ry = p.h + (r() < 0.2 ? Math.PI / 2 : 0); for (let k = 0; k < h; k++) A.push({ x: p.x, y: 1.45 + k * 2.9, z: p.z, ry, c: pick(cols) }); });
      inst(g, new V.BoxGeometry(5, 2.85, 12), lam(0xffffff), A);
      for (let i = 0; i < path.N; i += 22) { const s = (i / 22) % 2 ? 1 : -1, p = DM.at(path, i * path.step, s * (W0 + 1.6)); B.push({ x: p.x, y: 5, z: p.z }); const q = DM.at(path, i * path.step, s * (W0 - 0.8)); C.push({ x: q.x, y: 10, z: q.z, ry: p.h }); const l = DM.at(path, i * path.step, s * 5.4); D.push({ x: l.x, y: 0.05, z: l.z, rx: -Math.PI / 2 }); }
      inst(g, new V.BoxGeometry(0.3, 10, 0.3), lam(0x4d5a64), B);
      inst(g, new V.BoxGeometry(5, 0.25, 0.9), new V.MeshBasicMaterial({ color: 0xffe2a6 }), C);
      const glow = canvasTex(128, 128, c => { const q = c.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, 'rgba(255,214,140,.55)'); q.addColorStop(1, 'rgba(255,200,120,0)'); c.fillStyle = q; c.fillRect(0, 0, 128, 128); });
      inst(g, new V.CircleGeometry(9, 24), new V.MeshBasicMaterial({ map: glow, transparent: true, depthWrite: false, blending: V.AdditiveBlending }), D);
      const st = lam(0xd8552f);
      for (const [x, z, a] of [[-300, 40, 0.3], [-120, 260, 1.2], [260, 90, 2], [60, -190, 1.6]]) {
        const cr = new V.Group(), bx = (w, h, d, X, Y, Z) => { const m = new V.Mesh(new V.BoxGeometry(w, h, d), st); m.position.set(X, Y, Z); cr.add(m); };
        for (const X of [-9, 9]) for (const Z of [-8, 8]) bx(1.6, 46, 1.6, X, 23, Z);
        bx(20, 2, 2, 0, 30, 8); bx(20, 2, 2, 0, 30, -8); bx(4, 3, 78, 0, 47, 14); bx(1.4, 20, 1.4, 0, 57, -6);
        cr.position.set(x, 0, z); cr.rotation.y = a; g.add(cr);
      }
    } else if (track.props === 'outback') {
      scatter(path, r, 90, 5, 110, p => A.push({ x: p.x, y: 0.4, z: p.z, ry: r() * 6, sx: 1.2 + r() * 3, sy: 0.8 + r() * 2.4, sz: 1.2 + r() * 3, c: pick([0x8f3d22, 0xa34a29, 0x7a3420]) }));
      inst(g, new V.DodecahedronGeometry(1, 0), lam(0xffffff, { flatShading: true }), A);
      const T = [];
      scatter(path, r, 90, 7, 90, p => { const s = 0.8 + r() * 0.7; T.push({ x: p.x, y: 2.6 * s, z: p.z, s }); for (let k = 0; k < 3; k++) B.push({ x: p.x + (r() - 0.5) * 3.4 * s, y: (5.4 + r() * 1.8) * s, z: p.z + (r() - 0.5) * 3.4 * s, sx: 2.1 * s, sy: 1.15 * s, sz: 2.1 * s, ry: r() * 6, c: pick([0x6f8a55, 0x5d7a4b, 0x82965d]) }); });
      inst(g, new V.CylinderGeometry(0.2, 0.36, 5.4, 6), lam(0xeadcc6), T);
      inst(g, new V.IcosahedronGeometry(1, 0), lam(0xffffff, { flatShading: true }), B);
      scatter(path, r, 240, 2.5, 60, p => C.push({ x: p.x, y: 0.4, z: p.z, s: 0.6 + r() * 0.8, ry: r() * 6, c: pick([0xd3a34f, 0xbf8f45, 0xd9b565]) }));
      inst(g, new V.ConeGeometry(0.8, 1.2, 6), lam(0xffffff, { flatShading: true }), C);
      for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28 + 0.2, R = 480 + r() * 120, m = new V.Mesh(new V.CylinderGeometry(50 + r() * 60, 90 + r() * 70, 40 + r() * 50, 9), lam(0x9c4a33, { flatShading: true })); m.position.set(Math.cos(a) * R, 18, Math.sin(a) * R); g.add(m); }
    } else {
      const K = [], S = [];
      scatter(path, r, 300, 4.5, 90, p => { const s = 0.8 + r() * 1.1; K.push({ x: p.x, y: 0.7 * s, z: p.z, s }); A.push({ x: p.x, y: 3 * s, z: p.z, s, ry: r() * 6 }); B.push({ x: p.x, y: 5.3 * s, z: p.z, s, ry: r() * 6 }); });
      inst(g, new V.CylinderGeometry(0.25, 0.3, 1.6, 5), lam(0x5b4636), K);
      inst(g, new V.ConeGeometry(2.1, 3.8, 7), lam(0x2f6157, { flatShading: true }), A);
      inst(g, new V.ConeGeometry(1.5, 3, 7), lam(0xf4fafb, { flatShading: true }), B);
      scatter(path, r, 60, 3.5, 60, p => S.push({ x: p.x, y: 0.2, z: p.z, ry: r() * 6, sx: 1 + r() * 2, sy: 0.8 + r(), sz: 1 + r() * 2, c: pick([0x8fa3ac, 0xdfe9ec]) }));
      inst(g, new V.DodecahedronGeometry(1, 0), lam(0xffffff, { flatShading: true }), S);
      for (let i = 0; i < 16; i++) { const a = i / 16 * 6.28, R = 470 + r() * 130, h = 120 + r() * 130, w = 90 + r() * 60, x = Math.cos(a) * R, z = Math.sin(a) * R; const m = new V.Mesh(new V.ConeGeometry(w, h, 6), lam(0x7d9aa8, { flatShading: true })); m.position.set(x, h / 2 - 6, z); m.rotation.y = r() * 6; g.add(m); const c = new V.Mesh(new V.ConeGeometry(w * 0.45, h * 0.45, 6), lam(0xffffff, { flatShading: true })); c.position.set(x, h * 0.78 - 4, z); c.rotation.y = m.rotation.y; g.add(c); }
    }
  }

  // ---- Cars (original low-poly shapes, nose towards +z) ----
  const prof = { // [z, y] outlines: body, glasshouse
    0: { b: [[-2.1, .42], [-2.15, .95], [-1.5, 1.02], [.75, .92], [1.95, .74], [2.15, .55], [2.1, .32], [-2, .3]], c: [[-1.55, .98], [-.75, 1.42], [.1, 1.44], [.95, .9]], w: 1.35 },
    1: { b: [[-1.85, .42], [-1.92, 1.0], [.85, .96], [1.7, .82], [1.92, .6], [1.88, .32], [-1.78, .3]], c: [[-1.82, .98], [-1.5, 1.56], [.15, 1.56], [1, .94]], w: 1.32 },
    2: { b: [[-2.3, .45], [-2.34, .98], [-.72, .98], [.95, .98], [2.05, .86], [2.24, .6], [2.2, .34], [-2.2, .32]], c: [[-.78, .96], [-.6, 1.55], [.35, 1.55], [1.1, .96]], w: 1.32 }
  };
  const geoCache = {};
  function extrude(pts, width, bevel) {
    const s = new V.Shape(); pts.forEach((p, i) => i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1])); s.closePath();
    const g = new V.ExtrudeGeometry(s, { depth: width, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1, steps: 1 });
    g.translate(0, 0, -width / 2); g.rotateY(-Math.PI / 2); return g;
  }
  let blobTex;
  DM.makeCar = function (look, ghost) {
    const P = prof[look.b], paint = DM.PAINTS[look.p].hex, k = 'b' + look.b;
    if (!geoCache[k]) geoCache[k] = [extrude(P.b, 1.62, 0.1), extrude(P.c, P.w - 0.1, 0.05), new V.BoxGeometry(P.w - 0.12, 0.07, P.c[2][0] - P.c[1][0] + 0.12)];
    if (!geoCache.w) { geoCache.w = new V.CylinderGeometry(0.36, 0.36, 0.3, 14).rotateZ(Math.PI / 2); geoCache.r = new V.CylinderGeometry(0.2, 0.2, 0.32, 6).rotateZ(Math.PI / 2); }
    const g = new V.Group(), body = new V.Group(); g.add(body);
    const M = (c, o) => { const m = lam(c, o); if (ghost) { m.transparent = true; m.opacity = 0.3; m.depthWrite = false; } return m; };
    const pm = M(paint, { flatShading: true }), dark = M(0x1a2128), add = (geo, m, x, y, z, par) => { const q = new V.Mesh(geo, m); q.position.set(x, y, z); (par || body).add(q); return q; };
    add(geoCache[k][0], pm, 0, 0, 0); add(geoCache[k][1], M(0x22303a, { flatShading: true }), 0, 0, 0);
    add(geoCache[k][2], pm, 0, P.c[1][1] + 0.06, (P.c[1][0] + P.c[2][0]) / 2);
    const front = P.b.reduce((a, p) => Math.max(a, p[0]), 0), back = P.b.reduce((a, p) => Math.min(a, p[0]), 0);
    add(new V.BoxGeometry(1.84, 0.12, 0.5), dark, 0, 0.3, front - 0.05);
    add(new V.BoxGeometry(1.7, 0.1, 0.4), dark, 0, 0.3, back + 0.1);
    if (look.b === 0) { add(new V.BoxGeometry(1.7, 0.07, 0.42), dark, 0, 1.38, back + 0.28); for (const s of [-.6, .6]) add(new V.BoxGeometry(0.07, 0.36, 0.2), dark, s, 1.18, back + 0.3); }
    if (look.b === 1) add(new V.BoxGeometry(1.3, 0.07, 0.4), pm, 0, 1.64, -1.72);
    if (look.b === 2) { add(new V.BoxGeometry(1.4, 0.05, 1.35), dark, 0, 1.1, -1.5); add(new V.BoxGeometry(1.45, 0.08, 0.1), dark, 0, 1.66, -.7); }
    const stripe = M(0xfff6e6); add(new V.BoxGeometry(1.85, 0.1, (front - back) * 0.62), stripe, 0, 0.62, -0.1);
    const lm = new V.MeshBasicMaterial({ color: 0xfff3c9 }), tm = new V.MeshBasicMaterial({ color: 0x8e1712 });
    if (!ghost) for (const s of [-.62, .62]) { add(new V.BoxGeometry(0.42, 0.14, 0.1), lm, s, 0.66, front + 0.04); add(new V.BoxGeometry(0.46, 0.14, 0.1), tm, s, 0.8, back - 0.05); }
    const wheels = [], tyre = M(0x15181b), rim = M(0xd7dde0), fz = front - 0.78, bz = back + 0.78;
    for (const [x, z] of [[.88, fz], [-.88, fz], [.88, bz], [-.88, bz]]) { const h = new V.Group(); h.position.set(x, 0.36, z); const spin = new V.Group(); add(geoCache.w, tyre, 0, 0, 0, spin); add(geoCache.r, rim, 0, 0, 0, spin); h.add(spin); g.add(h); wheels.push({ h, spin }); }
    const flame = new V.Mesh(new V.ConeGeometry(0.2, 1.3, 7).rotateX(-Math.PI / 2), new V.MeshBasicMaterial({ color: 0x7fe3ff, transparent: true, opacity: 0.85 })); flame.position.set(0.45, 0.38, back - 0.7); flame.visible = false; g.add(flame);
    if (!ghost) {
      blobTex = blobTex || canvasTex(64, 64, c => { const q = c.createRadialGradient(32, 32, 6, 32, 32, 32); q.addColorStop(0, 'rgba(0,0,0,.6)'); q.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = q; c.fillRect(0, 0, 64, 64); });
      const b = new V.Mesh(new V.PlaneGeometry(3.4, 6), new V.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false })); b.rotation.x = -Math.PI / 2; b.position.y = 0.06; g.add(b);
    }
    let roll = 0, pitch = 0, last = 0;
    g.userData.pose = function (c, dt, steer, brake, boost) {
      g.position.set(c.x, 0, c.z); g.rotation.y = c.h;
      const sp = c.speed || 0, acc = dt > 0 ? Math.max(-30, Math.min(30, (sp - last) / dt)) : 0; last = sp;
      roll += ((c.slip || 0) * Math.min(1, sp / 15) * 0.16 - roll) * Math.min(1, dt * 7); pitch += (-acc * 0.0022 - pitch) * Math.min(1, dt * 6);
      body.rotation.z = roll; body.rotation.x = pitch;
      wheels.forEach((w, i) => { w.spin.rotation.x += sp * dt / 0.36; if (i < 2) w.h.rotation.y = (steer || 0) * 0.35 + Math.max(-.6, Math.min(.6, (c.slip || 0) * 0.8)); });
      tm.color.set(brake ? 0xff3b26 : 0x8e1712); flame.visible = !!boost; flame.scale.z = 0.7 + Math.random() * 0.6;
    };
    g.userData.back = back;
    return g;
  };
  DM.nameTag = function (text) {
    const t = canvasTex(256, 56, (c, w, h) => { c.font = '600 32px "Barlow Condensed", Arial Narrow, sans-serif'; const tw = Math.min(240, c.measureText(text).width + 24); c.fillStyle = 'rgba(16,30,38,.78)'; c.fillRect((w - tw) / 2, 6, tw, 44); c.fillStyle = '#fff6e6'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, w / 2, h / 2 + 1, 230); });
    const s = new V.Sprite(new V.SpriteMaterial({ map: t, depthTest: false, fog: false })); s.scale.set(4.4, 0.96, 1); s.position.y = 2.8; return s;
  };

  // ---- Tyre smoke and skid marks, each one draw call ----
  DM.Smoke = function (scene) {
    const N = 420, pos = new Float32Array(N * 3), data = new Float32Array(N * 2), col = new Float32Array(N * 3), v = [], c = new V.Color(); let head = 0;
    for (let i = 0; i < N; i++) { v.push({ l: 0, m: 1, x: 0, y: 0, z: 0, s: 1 }); pos[i * 3 + 1] = -50; }
    const g = new V.BufferGeometry(); g.setAttribute('position', new V.BufferAttribute(pos, 3)); g.setAttribute('data', new V.BufferAttribute(data, 2)); g.setAttribute('tint', new V.BufferAttribute(col, 3));
    const m = new V.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { h: { value: 700 } },
      vertexShader: 'attribute vec2 data;attribute vec3 tint;uniform float h;varying float a;varying vec3 t;void main(){a=data.y;t=tint;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=min(h*.6,data.x*h/max(1.,-p.z));}',
      fragmentShader: 'varying float a;varying vec3 t;void main(){vec2 p=gl_PointCoord-.5;float d=length(p)*2.;float k=smoothstep(1.,.35,d)*a;if(k<.01)discard;gl_FragColor=vec4(t*(1.-.18*(p.y+.5)),k);\n#include <colorspace_fragment>\n}' });
    const pts = new V.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 5; scene.add(pts);
    this.resize = h => { m.uniforms.h.value = h; };
    this.puff = (x, z, vx, vz, hex, big) => { const p = v[head], i = head; head = (head + 1) % N; p.l = p.m = 0.7 + Math.random() * 0.7; p.x = vx * 0.25 + (Math.random() - .5) * 2; p.z = vz * 0.25 + (Math.random() - .5) * 2; p.y = 0.8 + Math.random(); p.s = big; pos[i * 3] = x; pos[i * 3 + 1] = 0.3; pos[i * 3 + 2] = z; c.set(hex); col.set([c.r, c.g, c.b], i * 3); };
    this.update = dt => { for (let i = 0; i < N; i++) { const p = v[i]; if (p.l <= 0) { data[i * 2 + 1] = 0; continue; } p.l -= dt; const k = Math.max(0, p.l / p.m); pos[i * 3] += p.x * dt; pos[i * 3 + 1] += p.y * dt; pos[i * 3 + 2] += p.z * dt; data[i * 2] = (0.9 + (1 - k) * 3.2) * p.s; data[i * 2 + 1] = k * 0.42; } for (const a of ['position', 'data', 'tint']) g.attributes[a].needsUpdate = true; };
    this.clear = () => { for (const p of v) p.l = 0; };
  };
  DM.Skids = function (scene) {
    const N = 1600, pos = new Float32Array(N * 12), idx = []; let head = 0; for (let i = 0; i < N; i++) idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2);
    const g = new V.BufferGeometry(); g.setAttribute('position', new V.BufferAttribute(pos, 3)); g.setIndex(idx);
    const m = new V.Mesh(g, new V.MeshBasicMaterial({ color: 0x0c0f12, transparent: true, opacity: 0.42, depthWrite: false, side: V.DoubleSide })); m.frustumCulled = false; m.renderOrder = 1; scene.add(m);
    this.lay = (a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, x = dz / l * 0.15, z = -dx / l * 0.15; pos.set([a[0] + x, .05, a[1] + z, a[0] - x, .05, a[1] - z, b[0] + x, .05, b[1] + z, b[0] - x, .05, b[1] - z], head * 12); head = (head + 1) % N; g.attributes.position.needsUpdate = true; };
    this.clear = () => { pos.fill(0); g.attributes.position.needsUpdate = true; };
  };
  DM.dispose = function (o) { o.traverse(m => { if (m.geometry && !Object.values(geoCache).flat().includes(m.geometry)) m.geometry.dispose(); for (const x of [].concat(m.material || [])) { if (x.map && x.map !== blobTex) x.map.dispose(); x.dispose(); } }); if (o.parent) o.parent.remove(o); };
})();
