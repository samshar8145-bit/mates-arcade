// Tracks: a loop of control points (metres) plus a colour theme.
DM.HALF = 8;      // half the road width
DM.WALL = 11.5;   // centre line to barrier
DM.TRACKS = [
  { id: 'docks', name: 'Dockside', blurb: 'Night. Containers. Tight corners.',
    pts: [[-60,-100],[40,-95],[130,-92],[170,-45],[130,2],[62,8],[34,44],[70,84],[140,92],[156,140],[95,172],[-10,152],[-52,92],[-105,62],[-170,72],[-208,20],[-196,-55],[-150,-90]],
    sky: 0x16283f, fog: 0x1f3a55, ground: 0x26333f, road: 0x3b444e, line: 0xf2e6c4, wall: 0xd9dfe2, wall2: 0xff5a36,
    sun: 0xb8d4ff, sunI: 2.3, amb: 0xb4cbe4, ambI: 2.9, props: 'docks' },
  { id: 'ridge', name: 'Red Ridge', blurb: 'Outback dusk. Big fast sweepers.',
    pts: [[-225,0],[-205,-100],[-115,-150],[0,-122],[85,-150],[190,-142],[242,-50],[202,42],[112,50],[58,-8],[-20,-20],[-62,50],[-4,120],[-32,190],[-130,184],[-195,100]],
    sky: 0xf7a35c, fog: 0xf0a468, ground: 0xb2502c, road: 0x5a4a49, line: 0xffe9c2, wall: 0xf6e7cf, wall2: 0x20616b,
    sun: 0xffd9a0, sunI: 2.2, amb: 0xffc9a3, ambI: 1.5, props: 'outback' },
  { id: 'pass', name: 'Frost Pass', blurb: 'Snowy hairpins. Pure sideways.',
    pts: [[-60,-126],[60,-122],[150,-116],[186,-76],[145,-42],[40,-50],[-46,-46],[-84,-8],[-46,30],[50,22],[142,32],[176,76],[132,116],[20,108],[-90,122],[-172,102],[-192,20],[-200,-62],[-180,-120]],
    sky: 0xbfe0ec, fog: 0xcfe8f0, ground: 0xe9f2f4, road: 0x59666f, line: 0xffffff, wall: 0x2b5a55, wall2: 0xffc531,
    sun: 0xffffff, sunI: 1.9, amb: 0xd6ecff, ambI: 1.5, props: 'snow' }
];

DM.buildPath = function (track) {
  if (track.path) return track.path;
  const P = track.pts, n = P.length, raw = [];
  for (let i = 0; i < n; i++) {
    const a = P[(i + n - 1) % n], b = P[i], c = P[(i + 1) % n], d = P[(i + 2) % n];
    for (let k = 0; k < 40; k++) {
      const t = k / 40, t2 = t * t, t3 = t2 * t;
      const f = j => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3);
      raw.push([f(0), f(1)]);
    }
  }
  const acc = [0];
  for (let i = 1; i <= raw.length; i++) {
    const a = raw[i - 1], b = raw[i % raw.length];
    acc.push(acc[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const length = acc[raw.length], N = Math.round(length / 2), step = length / N;
  const x = [], z = [], tx = [], tz = [], curve = [];
  for (let i = 0, j = 0; i < N; i++) {
    const s = i * step;
    while (acc[j + 1] < s) j++;
    const u = (s - acc[j]) / (acc[j + 1] - acc[j]), a = raw[j], b = raw[(j + 1) % raw.length];
    x.push(a[0] + (b[0] - a[0]) * u); z.push(a[1] + (b[1] - a[1]) * u);
  }
  for (let i = 0; i < N; i++) {
    const p = (i + N - 1) % N, q = (i + 1) % N, dx = x[q] - x[p], dz = z[q] - z[p], l = Math.hypot(dx, dz);
    tx.push(dx / l); tz.push(dz / l);
  }
  for (let i = 0; i < N; i++) {
    const p = (i + N - 2) % N, q = (i + 2) % N;
    curve.push(DM.wrap(Math.atan2(tx[q], tz[q]) - Math.atan2(tx[p], tz[p])) / (4 * step));
  }
  return track.path = { N, step, length, x, z, tx, tz, curve };
};
DM.wrap = a => { a = (a + Math.PI) % (Math.PI * 2); return a < 0 ? a + Math.PI : a - Math.PI; };
// Position on the track at distance d, offset sideways (positive = left)
DM.at = function (path, d, side) {
  let f = d / path.step, i = Math.floor(f); const u = f - i;
  i = ((i % path.N) + path.N) % path.N; const j = (i + 1) % path.N;
  const tx = path.tx[i], tz = path.tz[i];
  return { x: path.x[i] + (path.x[j] - path.x[i]) * u + tz * side, z: path.z[i] + (path.z[j] - path.z[i]) * u - tx * side, h: Math.atan2(tx, tz), i };
};
