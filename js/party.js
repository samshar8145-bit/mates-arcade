// One party for every game. The host's browser runs the games; friends connect with a code.
A.party = (function () {
  const PRE = 'matesarcade-v1-', AB = 'BCDFGHJKMNPQRTVWXYZ23456789', on = {}, now = () => performance.now();
  let peer, conn, conns = new Map(), S, timer, joinT, seen = 0, us = false;
  const int = (v, m) => { v = Math.floor(+v); return v >= 0 && v < m ? v : 0; }, nm = n => { if (!Array.isArray(n)) return [0, 0]; const o = [int(n[0], 20), int(n[1], 20)], t = A.cleanName(n[2]); if (t) o.push(t); return o; }, emit = (k, a, b) => on[k] && on[k](a, b);
  const why = e => ({ 'peer-unavailable': 'No party found with that code. Check it with your friend and try again.', 'browser-incompatible': 'This browser can\'t join parties. Try an up-to-date Chrome, Edge, Firefox or Safari.' })[e.type] || 'Couldn\'t reach the party service. Check your internet. Some school and work networks don\'t allow it.';
  const fail = m => { leave(); emit('error', m); }, opts = () => Object.assign({ debug: 0 }, A.config.peerServer);
  const people = () => S.ps.map(p => ({ id: p.id, n: p.n, c: p.c, w: p.w }));
  function lobby() { const m = { t: 'l', code: S.code, ps: people(), busy: S.busy }; conns.forEach((k, id) => k.c.open && k.c.send(Object.assign({ you: id }, m))); S.me = 0; emit('lobby', S); }
  const cast = m => conns.forEach(k => { if (k.c.open && k.in) k.c.send(m); });
  function drop(id) { if (!conns.delete(id) || !S) return; S.ps = S.ps.filter(p => p.id !== id); emit('left', id); lobby(); }
  function host(n) {
    leave(); us = false; const code = Array.from({ length: 5 }, () => AB[Math.floor(Math.random() * AB.length)]).join(''); S = { host: true, code, me: 0, next: 1, busy: '', ps: [{ id: 0, n, c: 0, w: 0 }] }; peer = new Peer(PRE + code, opts()); joinT = setTimeout(() => fail(why({})), 15000);
    peer.on('open', () => { clearTimeout(joinT); if (S) lobby(); }); peer.on('disconnected', () => { if (!us) setTimeout(() => { try { peer && !peer.destroyed && peer.disconnected && peer.reconnect(); } catch (e) {} }, 2000); });
    peer.on('error', e => { if (!S) return; if (e.type === 'unavailable-id') host(n); else if (e.type !== 'peer-unavailable' && !conns.size && !S.busy) fail(why(e)); });
    peer.on('connection', c => c.on('open', () => {
      if (!S) return c.close(); if (S.ps.length >= A.config.maxPlayers) { c.send({ t: 'full' }); return setTimeout(() => c.close(), 500); } const id = S.next++, k = { c, seen: now(), in: false, em: 0, x: 0 }; conns.set(id, k);
      c.on('data', m => { if (!S || !conns.has(id) || !m || typeof m !== 'object') return; k.seen = now();
        if (m.t === 'me') { const p = S.ps.find(q => q.id === id); if (p) p.n = nm(m.n); else if (!k.in) { k.in = true; const used = S.ps.map(q => q.c); S.ps.push({ id, n: nm(m.n), c: [0, 1, 2, 3, 4, 5, 6, 7].find(v => !used.includes(v)) || 0, w: 0 }); } lobby(); }
        else if (!k.in) return; else if (m.t === 'i') emit('input', id, m); else if (m.t === 'x') { k.xn = now() - k.x > 1000 ? 0 : k.xn + 1; if (!k.xn) k.x = now(); if (k.xn < 60) { emit('event', id, m.v); } } else if (m.t === 'e' && now() - k.em > 800) { k.em = now(); chat(id, int(m.e, 4)); } });
      c.on('close', () => drop(id)); c.on('error', () => drop(id));
    }));
    timer = setInterval(() => conns.forEach((k, id) => { if (now() - k.seen > 20000) { k.c.close(); drop(id); } else if (k.c.open) k.c.send({ t: 'p' }); }), 2000);
  }
  function chat(id, e) { cast({ t: 'e', id, e }); emit('chat', id, e); }
  function join(code, n) {
    leave(); us = false; S = { host: false, code, ps: [], busy: '' }; peer = new Peer(opts()); joinT = setTimeout(() => fail('That took too long. The code may be wrong, or this network may block parties.'), 15000);
    peer.on('error', e => { if (S && (!conn || !conn.open)) fail(why(e)); });
    peer.on('open', () => { conn = peer.connect(PRE + code, { serialization: 'json', reliable: true }); conn.on('open', () => { seen = now(); conn.send({ t: 'me', n }); }); conn.on('close', () => { if (!us) fail('The party has ended.'); });
      conn.on('data', m => { if (!S || !m || typeof m !== 'object') return; seen = now(); const ps = a => (Array.isArray(a) ? a : []).slice(0, 16).map(p => ({ id: +p.id, n: nm(p.n), c: int(p.c, 8), w: int(p.w, 999), bot: !!p.bot }));
        if (m.t === 'full') fail('That party is full.'); else if (m.t === 'l') { clearTimeout(joinT); S.me = m.you; S.ps = ps(m.ps); S.busy = A.games[m.busy] ? m.busy : ''; emit('lobby', S); } else if (m.t === 'go' && A.games[m.g]) emit('go', Object.assign(m, { P: ps(m.P) })); else if (m.t === 'd') emit('data', m.d); else if (m.t === 'art') emit('art', m); else if (m.t === 'r' && Array.isArray(m.r)) emit('results', m.r); else if (m.t === 'e') emit('chat', m.id, int(m.e, 4)); else if (m.t === 'stop') emit('stop'); });
      timer = setInterval(() => { if (conn && conn.open) { conn.send({ t: 'p' }); if (now() - seen > 20000) fail('Lost the connection to the party.'); } }, 2000); });
  }
  function leave() { us = true; clearInterval(timer); clearTimeout(joinT); const p = peer; peer = conn = null; S = null; conns.clear(); if (p) try { p.destroy(); } catch (e) {} }
  addEventListener('pagehide', leave);
  return { on, host, join, leave, lobby, cast, send: m => { if (conn && conn.open) conn.send(m); }, chat: e => { if (S) S.host ? chat(0, e) : conn && conn.open && conn.send({ t: 'e', e }); }, rename: n => { if (!S) return; if (S.host) { S.ps[0].n = n; lobby(); } else if (conn && conn.open) conn.send({ t: 'me', n }); }, get S() { return S; }, get guests() { return conns.size; } };
})();
