// Parties. The host's browser runs the party; friends connect to it with a code.
// Names come from word lists, or players can type their own (cleaned up and kept short).
DM.ADJ = ['Turbo', 'Sideways', 'Smoky', 'Sneaky', 'Rapid', 'Wobbly', 'Mighty', 'Cheeky', 'Dusty', 'Electric', 'Sleepy', 'Golden', 'Cosmic', 'Rowdy', 'Slippery', 'Grumpy', 'Lucky', 'Frosty', 'Spicy', 'Bouncy'];
DM.NOUN = ['Wombat', 'Magpie', 'Goanna', 'Dingo', 'Quokka', 'Cassowary', 'Platypus', 'Bilby', 'Kookaburra', 'Emu', 'Taipan', 'Possum', 'Galah', 'Echidna', 'Wallaby', 'Yabby', 'Koala', 'Numbat', 'Cockatoo', 'Barramundi'];
DM.EMOTES = ['👋 Hi!', '🔥 Nice drift!', '😂 Haha!', '🏁 Rematch?'];
DM.cleanName = s => typeof s === 'string' ? s.normalize('NFC').replace(/[^\p{L}\p{M}\p{N} _.!-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14) : '';
DM.nameOf = n => n[2] || DM.ADJ[n[0]] + ' ' + DM.NOUN[n[1]];

DM.net = (function () {
  const PRE = 'driftmates-v1-', AB = 'BCDFGHJKMNPQRTVWXYZ23456789';
  let peer, conn, conns, S, me, timer, on = {}, seen, closedByUs, joinTimer;
  const now = () => performance.now(), int = (v, max) => { v = Math.floor(Number(v)); return v >= 0 && v < max ? v : 0; };
  const num = (v, a, b) => { v = Number(v); return Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : 0; };
  const look = o => { o = o || {}; const n = Array.isArray(o.n) ? o.n : [0, 0]; const t = DM.cleanName(n[2]); return { n: [int(n[0], DM.ADJ.length), int(n[1], DM.NOUN.length)].concat(t ? [t] : []), b: int(o.b, DM.BODIES.length), p: int(o.p, DM.PAINTS.length), k: int(o.k, DM.SMOKES.length) }; };
  const state = a => Array.isArray(a) && a.length >= 9 ? [num(a[0], -900, 900), num(a[1], -900, 900), num(a[2], -1e4, 1e4), num(a[3], -90, 90), num(a[4], -90, 90), num(a[5], -1, 1), num(a[6], -1e3, 1e5), num(a[7], 0, 1e7), int(a[8], 8)] : null;
  const emit = (k, v) => on[k] && on[k](v);
  const opts = () => Object.assign({ debug: 0 }, DM.config.peerServer);
  const fail = m => { leave(); emit('error', m); };
  const reason = e => ({ 'peer-unavailable': 'No party found with that code. Check it with your friend and try again.', 'browser-incompatible': 'This browser can\'t join parties. Try an up-to-date Chrome, Edge, Firefox or Safari.' })[e.type] || 'Couldn\'t reach the party service. Check your internet. Some school and work networks don\'t allow it.';

  // ---- host side ----
  function host(profile) {
    leave(); closedByUs = false; const code = Array.from({ length: 5 }, () => AB[Math.floor(Math.random() * AB.length)]).join('');
    conns = new Map(); me = 0; S = { host: true, code, track: 0, laps: 3, racing: false, next: 1, ps: [Object.assign({ id: 0 }, look(profile))] };
    peer = new Peer(PRE + code, opts());
    joinTimer = setTimeout(() => fail(reason({})), 15000);
    peer.on('open', () => { clearTimeout(joinTimer); if (S) lobby(); });
    peer.on('disconnected', () => { if (peer && !peer.destroyed && !closedByUs) setTimeout(() => { try { peer && !peer.destroyed && peer.disconnected && peer.reconnect(); } catch (e) {} }, 2000); });
    peer.on('error', e => { if (!S) return; if (e.type === 'unavailable-id') host(profile); else if (e.type !== 'peer-unavailable' && conns.size === 0 && !S.racing) fail(reason(e)); });
    peer.on('connection', c => {
      c.on('open', () => {
        if (!S) return c.close();
        if (S.ps.length >= DM.config.maxPlayers) { c.send({ t: 'full' }); return setTimeout(() => c.close(), 500); }
        const id = S.next++; let joined = false; conns.set(id, { c, seen: now(), em: 0 });
        c.on('data', m => {
          const k = conns.get(id); if (!S || !k || !m || typeof m !== 'object') return; k.seen = now();
          if (m.t === 'me') { const i = S.ps.findIndex(p => p.id === id); if (i >= 0) Object.assign(S.ps[i], look(m.p)); else if (!joined) { joined = true; S.ps.push(Object.assign({ id }, look(m.p))); } lobby(); }
          else if (joined) handle(id, m);
        });
        c.on('close', () => drop(id)); c.on('error', () => drop(id));
      });
    });
    let tick = 0;
    timer = setInterval(() => {
      if (!S) return; tick++;
      if (S.racing) { const w = S.ps.filter(p => p.s).map(p => [p.id].concat(p.s)); if (conns.size) cast({ t: 'w', w }); emit('world', w); checkEnd(); }
      if (tick % 30 === 0) { for (const [id, k] of conns) { if (now() - k.seen > 20000) { k.c.close(); drop(id); } else k.c.send({ t: 'p' }); } }
    }, 66);
  }
  const cast = m => { for (const k of conns.values()) if (k.c.open) k.c.send(m); };
  const pub = () => S.ps.map(p => ({ id: p.id, n: p.n, b: p.b, p: p.p, k: p.k }));
  function lobby() { const m = { t: 'l', code: S.code, track: S.track, laps: S.laps, racing: S.racing, ps: pub() }; for (const [id, k] of conns) if (k.c.open) k.c.send(Object.assign({ you: id }, m)); emit('lobby', Object.assign({ you: 0, host: true }, m)); }
  function drop(id) { if (!conns || !conns.delete(id) || !S) return; S.ps = S.ps.filter(p => p.id !== id); lobby(); if (S.racing) checkEnd(); }
  function handle(id, m) {
    const p = S.ps.find(q => q.id === id); if (!p) return;
    if (m.t === 's' && S.racing && p.in) { const s = state(m.s); if (s) p.s = s; }
    else if (m.t === 'f' && S.racing && p.in && p.f == null) { p.f = num(m.f, 5, 3600); p.sc = num(m.sc, 0, 1e7); if (!S.first) S.first = now(); cast({ t: 'd', id, f: p.f }); emit('done', { id, f: p.f }); }
    else if (m.t === 'e') { const k = conns.get(id); if (k) { if (now() - k.em < 700) return; k.em = now(); } const e = { t: 'e', id, e: int(m.e, DM.EMOTES.length) }; cast(e); emit('emote', e); }
  }
  function checkEnd() {
    const r = S.ps.filter(p => p.in); if (!S.racing) return;
    if (r.every(p => p.f != null) || (S.first && now() - S.first > 45000) || now() - S.began > 900000) {
      S.racing = false; const list = r.map(p => ({ id: p.id, n: p.n, p: p.p, f: p.f == null ? null : p.f, sc: p.f == null ? (p.s ? p.s[7] : 0) : p.sc })).sort((a, b) => (a.f == null) - (b.f == null) || a.f - b.f);
      cast({ t: 'r', list }); lobby(); emit('results', list);
    }
  }
  function go() {
    if (!S || !S.host || S.racing || S.ps.length < 2) return;
    S.racing = true; S.first = 0; S.began = now(); const order = S.ps.slice().sort(() => Math.random() - 0.5);
    S.ps.forEach(p => { p.in = true; p.f = null; p.s = null; p.sc = 0; });
    const m = { t: 'g', track: S.track, laps: S.laps, ps: order.map(p => ({ id: p.id, n: p.n, b: p.b, p: p.p, k: p.k })) };
    cast(m); lobby(); emit('go', m);
  }

  // ---- friend side ----
  function join(code, profile) {
    leave(); closedByUs = false; code = String(code).toUpperCase().replace(/[^A-Z0-9]/g, ''); S = { host: false, code };
    peer = new Peer(opts()); joinTimer = setTimeout(() => fail('That took too long. The code may be wrong, or this network may block parties.'), 15000);
    peer.on('error', e => { if (S && (!conn || !conn.open)) fail(reason(e)); });
    peer.on('open', () => {
      conn = peer.connect(PRE + code, { serialization: 'json', reliable: true });
      conn.on('open', () => { seen = now(); conn.send({ t: 'me', p: look(profile) }); });
      conn.on('close', () => { if (!closedByUs) fail('The party has ended.'); });
      conn.on('data', m => {
        if (!S || !m || typeof m !== 'object') return; seen = now();
        const ps = a => (Array.isArray(a) ? a : []).slice(0, DM.config.maxPlayers).map(p => Object.assign({ id: Number(p.id) || 0 }, look(p)));
        if (m.t === 'full') fail('That party is full.');
        else if (m.t === 'l') { clearTimeout(joinTimer); me = m.you; emit('lobby', { you: me, host: false, code: S.code, track: int(m.track, DM.TRACKS.length), laps: int(m.laps, 10) || 3, racing: !!m.racing, ps: ps(m.ps) }); }
        else if (m.t === 'g') emit('go', { track: int(m.track, DM.TRACKS.length), laps: int(m.laps, 10) || 3, ps: ps(m.ps) });
        else if (m.t === 'w' && Array.isArray(m.w)) emit('world', m.w.slice(0, 8).map(a => { const s = state(Array.isArray(a) ? a.slice(1) : 0); return s && [Number(a[0])].concat(s); }).filter(Boolean));
        else if (m.t === 'd') emit('done', { id: m.id, f: num(m.f, 0, 3600) });
        else if (m.t === 'e') emit('emote', { id: m.id, e: int(m.e, DM.EMOTES.length) });
        else if (m.t === 'r' && Array.isArray(m.list)) emit('results', m.list.slice(0, 8).map(p => ({ id: p.id, n: look(p).n, p: look(p).p, f: p.f == null ? null : num(p.f, 0, 3600), sc: num(p.sc, 0, 1e7) })));
      });
      timer = setInterval(() => { if (conn && conn.open) { conn.send({ t: 'p' }); if (now() - seen > 20000) fail('Lost the connection to the party.'); } }, 2000);
    });
  }
  const send = m => { if (!S) return; if (S.host) handle(0, m); else if (conn && conn.open) conn.send(m); };
  function leave() { closedByUs = true; clearInterval(timer); clearTimeout(joinTimer); const p = peer; peer = conn = null; S = null; if (p) try { p.destroy(); } catch (e) {} if (conns) conns.clear(); }
  addEventListener('pagehide', leave);
  return { on, host, join, leave, go, send,
    setLook(p) { if (!S) return; if (S.host) { Object.assign(S.ps[0], look(p)); lobby(); } else send({ t: 'me', p: look(p) }); },
    setRace(o) { if (S && S.host && !S.racing) { Object.assign(S, o); lobby(); } },
    get active() { return !!S; }, get isHost() { return !!(S && S.host); }, get me() { return me; } };
})();
