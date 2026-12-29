(function () {
  const $ = id => document.getElementById(id), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const hex = n => '#' + n.toString(16).padStart(6, '0');
  const fmt = t => { if (t == null) return 'DNF'; const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(2); };
  const commas = n => Math.round(n).toLocaleString('en-AU');

  // ---- Saved progress (this browser only) ----
  const save = { n: [Math.floor(Math.random() * DM.ADJ.length), Math.floor(Math.random() * DM.NOUN.length)], b: Math.floor(Math.random() * 3), p: Math.floor(Math.random() * 4), k: 0, coins: 0, own: [], track: 0, best: {}, ghost: {} };
  try { const o = JSON.parse(localStorage.getItem('driftmates') || '{}'); for (const k in save) if (o[k] !== undefined) save[k] = o[k]; } catch (e) {}
  // Same name as the rest of the arcade
  try { const s = JSON.parse(localStorage.getItem('mates-name')); if (Array.isArray(s)) save.n = s; } catch (e) {}
  { const a = Array.isArray(save.n) ? save.n : [], t = DM.cleanName(a[2]); save.n = [DM.ADJ[a[0]] ? a[0] : 0, DM.NOUN[a[1]] ? a[1] : 0].concat(t ? [t] : []); }
  if (!DM.PAINTS[save.p]) save.p = 0; if (!DM.SMOKES[save.k]) save.k = 0; if (!DM.BODIES[save.b]) save.b = 0; if (!DM.TRACKS[save.track]) save.track = 0;
  const store = () => { try { localStorage.setItem('driftmates', JSON.stringify(save)); localStorage.setItem('mates-name', JSON.stringify(save.n)); } catch (e) {} };
  const look = () => ({ n: save.n, b: save.b, p: save.p, k: save.k });

  // ---- Renderer ----
  let gl; try { gl = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' }); } catch (e) { $('fatal').hidden = false; $('fatal').textContent = 'This browser can\'t show 3D graphics. Try an up-to-date Chrome, Edge, Firefox or Safari, and check that hardware acceleration is switched on.'; return; }
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(62, 1, 0.3, 1400);
  const smoke = new DM.Smoke(scene), skids = new DM.Skids(scene);
  let ratio = Math.min(devicePixelRatio || 1, 1.5), world, worldIdx = -1, path, show, race = null, screen = 'home', camPos = new THREE.Vector3(), camAim = new THREE.Vector3(), shake = 0, orbit = 0.6;

  function size() {
    const w = innerWidth, h = innerHeight; gl.setPixelRatio(ratio); gl.setSize(w, h, false); cam.aspect = w / h;
    if (!race || race.over) { const tall = w < 721 && h > w; tall ? cam.setViewOffset(w, h, 0, h * 0.3, w, h) : cam.setViewOffset(w, h, -Math.min(210, w * 0.25), 0, w, h); } else cam.clearViewOffset();
    cam.updateProjectionMatrix(); smoke.resize(h * ratio * 0.9);
  }
  addEventListener('resize', size);

  function setWorld(i) {
    if (i === worldIdx) return; if (world) DM.dispose(world);
    worldIdx = i; const t = DM.TRACKS[i]; world = DM.buildWorld(t); path = world.userData.path; scene.add(world);
    scene.fog = new THREE.Fog(t.fog, 90, 620); scene.background = new THREE.Color(t.fog); skids.clear(); smoke.clear(); drawMapBase();
  }
  function showcase() {
    if (show) DM.dispose(show); show = DM.makeCar(look()); const s = DM.at(path, 14, 0);
    show.userData.pose({ x: s.x, z: s.z, h: s.h, speed: 0, slip: 0 }, 0, 0.7, false, false); scene.add(show); show.visible = !race;
  }

  // ---- Input ----
  const keys = {}, touch = {}; let useTouch = matchMedia('(pointer: coarse)').matches;
  const map = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'gas', KeyW: 'gas', ArrowDown: 'brake', KeyS: 'brake', Space: 'drift', KeyE: 'boost', KeyB: 'boost' };
  // Some browsers and keyboards leave out e.code, so fall back to the letter, then the old key number.
  const byKey = { arrowleft: 'left', a: 'left', arrowright: 'right', d: 'right', arrowup: 'gas', w: 'gas', arrowdown: 'brake', s: 'brake', ' ': 'drift', spacebar: 'drift', e: 'boost', b: 'boost' };
  const byNum = { 37: 'left', 65: 'left', 39: 'right', 68: 'right', 38: 'gas', 87: 'gas', 40: 'brake', 83: 'brake', 32: 'drift', 69: 'boost', 66: 'boost' };
  const control = e => map[e.code] || byKey[(e.key || '').toLowerCase()] || byNum[e.keyCode];
  const is = (e, code, key) => e.code === code || (e.key || '').toLowerCase() === key;
  let gotKey = false;
  const grab = () => { try { window.focus(); $('view').focus({ preventScroll: true }); } catch (e) {} };
  addEventListener('keydown', e => {
    if (!race && e.target && e.target.tagName === 'INPUT') return; if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = race && control(e);
    if (k) { keys[k] = true; gotKey = true; $('nokeys').hidden = true; e.preventDefault(); if (useTouch) { useTouch = false; touchUI(); } }
    DM.sound.start();
    if (e.repeat) return;
    if (race && is(e, 'KeyM', 'm')) act.sound();
    if (is(e, 'Escape', 'escape')) { if (race) (race.paused ? act.resume : act.pause)(); }
    if (race && is(e, 'KeyR', 'r')) reset();
    if (race && race.mode === 'party' && /^[1-4]$/.test(e.key)) emote(+e.key - 1);
  }, true);
  addEventListener('keyup', e => { const k = control(e); if (k) keys[k] = false; }, true);
  const release = () => { for (const k in keys) keys[k] = false; for (const k in touch) touch[k] = false; document.querySelectorAll('#touch .held').forEach(b => b.classList.remove('held')); };
  addEventListener('blur', () => { release(); if (race && race.mode !== 'party' && !race.over) act.pause(); });
  addEventListener('pointerdown', e => { if (race && !race.over) setTimeout(grab, 0); DM.sound.start(); if (e.pointerType === 'touch' && !useTouch) { useTouch = true; touchUI(); } });
  document.querySelectorAll('#touch button').forEach(b => {
    const set = v => e => { e.preventDefault(); touch[b.dataset.k] = v; b.classList.toggle('held', v); };
    b.addEventListener('pointerdown', set(true)); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(n, set(false)); b.addEventListener('contextmenu', e => e.preventDefault());
  });
  function touchUI() { $('touch').hidden = !useTouch; $('hud').classList.toggle('touching', useTouch); }
  function input() {
    const k = n => keys[n] || touch[n], brake = k('brake') ? 1 : 0;
    return { steer: (k('left') ? 1 : 0) - (k('right') ? 1 : 0), gas: brake && !keys.gas ? 0 : (keys.gas || useTouch) ? 1 : 0, brake, drift: !!k('drift'), boost: !!k('boost') };
  }

  // ---- Races ----
  function begin(mode, trackIdx, laps, entries) {
    endRace(); setWorld(trackIdx); skids.clear(); smoke.clear(); release();
    race = { mode, track: trackIdx, laps, t: -3.6, start: performance.now() + 3600, acc: 0, paused: false, over: false, beat: 4, lapStart: 0, best: null, lapNo: 0, net: 0, P: [] };
    entries.forEach((e, i) => {
      const p = Object.assign({ slot: i, car: DM.newCar(path, mode === 'trial' ? 0 : i), f: null, last: {}, inp: { steer: 0, gas: 0 } }, e); p.mesh = DM.makeCar(p.look); scene.add(p.mesh);
      if (!p.me) { p.tag = DM.nameTag(DM.nameOf(p.look.n)); p.mesh.add(p.tag); } else race.me = p; race.P.push(p);
    });
    if (mode === 'trial') { const g = save.ghost[DM.TRACKS[trackIdx].id]; race.rec = []; race.best = save.best[DM.TRACKS[trackIdx].id] || null; if (g) setGhost(g); }
    if (show) show.visible = false; $('menu').hidden = true; $('hud').hidden = false; $('pause').hidden = true; $('nokeys').hidden = true; grab(); setTimeout(grab, 60);
    $('emotes').hidden = mode !== 'party'; $('board').textContent = ''; $('msg').textContent = ''; $('combo').className = 'combo'; $('best').textContent = race.best ? 'Best lap ' + fmt(race.best) : ''; touchUI(); size();
    const c = race.me.car; camPos.set(c.x - Math.sin(c.h) * 14, 7, c.z - Math.cos(c.h) * 14); camAim.set(c.x, 1, c.z);
  }
  function setGhost(d) { race.ghost = d; if (!race.gm) { race.gm = DM.makeCar(look(), true); scene.add(race.gm); } }
  function endRace() { if (!race) return; for (const p of race.P) { if (p.tag) { p.tag.material.map.dispose(); p.tag.material.dispose(); p.mesh.remove(p.tag); } if (p.bubble) popBubble(p); DM.dispose(p.mesh); } if (race.gm) DM.dispose(race.gm); race = null; DM.sound.quiet(); }
  function bots() {
    const names = DM.NOUN.map((_, i) => i).sort(() => Math.random() - .5), list = [];
    for (let i = 0; i < 5; i++) list.push({ look: { n: [Math.floor(Math.random() * DM.ADJ.length), names[i]], b: i % 3, p: (save.p + 1 + i) % DM.PAINTS.length, k: i % 2 }, bot: { skill: 0.05 + i * 0.17, line: (i % 3 - 1) * 2.6 } });
    list.reverse(); list.push({ look: look(), me: true }); begin('bots', save.track, 3, list);
  }
  function reset() { if (!race || race.t < 0 || race.me.f != null) return; const c = race.me.car, p = DM.at(path, c.dist, 0); Object.assign(c, { x: p.x, z: p.z, h: p.h, vx: 0, vz: 0, yaw: 0, slip: 0, drift: 0, combo: 0, comboTime: 0, mult: 1, side: 0 }); }

  let msgTimer; function say(t, s) { $('msg').textContent = t; clearTimeout(msgTimer); msgTimer = setTimeout(() => { $('msg').textContent = ''; }, (s || 1.2) * 1000); }

  function step(dt) {
    const R = race, live = R.t >= 0;
    for (const p of R.P) {
      if (!p.me && !p.bot) continue; const c = p.car;
      if (p.bot || p.f != null) p.inp = DM.botInput(c, path, p.bot || { skill: 0.1, line: 0 }); else p.inp = input();
      if (!live) { p.inp.me = 1; continue; }
      const before = c.dist; DM.stepCar(c, p.inp, path, dt);
      if (p.me && p.f == null) events(p, c, before);
      if (p.f == null && c.dist >= R.laps * path.length && R.mode !== 'trial') finish(p);
    }
    if (live && R.mode !== 'trial') for (let i = 0; i < R.P.length; i++) for (let j = i + 1; j < R.P.length; j++) {
      const a = R.P[i], b = R.P[j], la = a.me || a.bot, lb = b.me || b.bot; if (!la && !lb) continue;
      const k = la ? DM.bump(a.car, b.car, la && lb) : DM.bump(b.car, a.car, false); if (k > 3 && (a.me || b.me)) { DM.sound.thud(k); shake = Math.min(0.5, k * 0.03); }
    }
  }
  function events(p, c, before) {
    const R = race, L = path.length;
    if (c.hit > 3) { DM.sound.thud(c.hit); shake = Math.min(0.9, c.hit * 0.05); }
    if (c.lost > 150) { say('Drift lost!', 0.9); } c.lost = 0;
    if (c.banked > 100) { flash('+' + commas(c.banked), 'Banked'); DM.sound.beep(660, 0.12, 0.16); DM.sound.beep(990, 0.25, 0.12); }
    const a = Math.floor(before / L), b = Math.floor(c.dist / L);
    if (b > a && b > R.lapNo) {
      R.lapNo = b; const lt = R.t - R.lapStart; R.lapStart = R.t;
      const id = DM.TRACKS[R.track].id;
      if (R.mode === 'trial') {
        const pb = R.best == null || lt < R.best; if (pb) { R.best = save.best[id] = lt; save.ghost[id] = R.rec; setGhost(R.rec); store(); }
        R.rec = []; say(pb ? 'New best! ' + fmt(lt) : fmt(lt), 2); pay(2 + Math.floor((c.score - (R.paid || 0)) / 250)); R.paid = c.score;
      } else if (b < R.laps) { if (R.best == null || lt < R.best) R.best = lt; say(b === R.laps - 1 ? 'Final lap!' : 'Lap ' + (b + 1), 1.4); }
      if (R.best != null) $('best').textContent = 'Best lap ' + fmt(R.best); DM.sound.beep(880, 0.3, 0.25);
    }
    if (R.mode === 'trial') { const lt = R.t - R.lapStart; if (lt >= R.rec.length * 0.1) R.rec.push([+c.x.toFixed(2), +c.z.toFixed(2), +c.h.toFixed(3)]); }
  }
  function pay(n) { save.coins += n; store(); return n; }
  function finish(p) {
    const R = race; p.f = R.t; const c = p.car; if (c.combo) { c.score += Math.round(c.combo); c.combo = 0; }
    p.sc = c.score; if (!p.me) return;
    say('Finish!', 2.4); DM.sound.beep(523, 0.5); DM.sound.beep(784, 0.7);
    if (R.mode === 'party') { sendState(); DM.net.send({ t: 'f', f: p.f, sc: p.sc }); setTimeout(() => { if (race === R && !R.over) say('Waiting for the others', 40); }, 2500); }
    else setTimeout(() => { if (race === R) { const done = R.P.filter(q => q.f != null).sort((a, b) => a.f - b.f), rest = R.P.filter(q => q.f == null).sort((a, b) => b.car.dist - a.car.dist); results(done.concat(rest).map(q => ({ me: q.me, n: q.look.n, p: q.look.p, f: q.f, sc: q.sc || q.car.score }))); } }, 2600);
  }
  function results(list) {
    const R = race; R.over = true; const mine = list.findIndex(r => r.me), party = R.mode === 'party', me = list[mine];
    const place = ['1st', '2nd', '3rd'][mine] || (mine + 1) + 'th';
    $('res-title').textContent = mine < 0 ? 'Results' : me.f == null ? 'Time\'s up' : mine === 0 ? 'You won!' : place + ' place';
    const king = list.reduce((a, b) => b.sc > a.sc ? b : a, list[0]); $('res-sub').textContent = king && king.sc > 0 ? 'Drift king: ' + DM.nameOf(king.n) + ' with ' + commas(king.sc) + ' points' : '';
    $('res-list').replaceChildren(...list.map((r, i) => { const li = document.createElement('li'); if (r.me) li.className = 'me'; const d = document.createElement('div'); d.textContent = (i + 1) + '. ' + DM.nameOf(r.n) + (r.me ? ' (you)' : ''); const s = document.createElement('small'); s.textContent = 'Drift ' + commas(r.sc); d.append(s); const e = document.createElement('em'); e.textContent = r.f == null ? (party ? 'DNF' : 'Still racing') : fmt(r.f); li.append(chip(r.p), d, e); return li; }));
    if (me) { const got = Math.floor(me.sc / 250) + (me.f == null ? 0 : [20, 12, 8][mine] || 4); pay(got); $('res-earn').textContent = '+' + got + ' coins'; } else $('res-earn').textContent = '';
    $('againbtn').textContent = party ? 'Back to party' : 'Race again'; $('exitbtn').textContent = party ? 'Leave party' : 'Main menu';
    $('hud').hidden = true; $('pause').hidden = true; $('menu').hidden = false; go('results'); $('msg').textContent = ''; size(); DM.sound.quiet();
  }
  const chip = p => { const c = document.createElement('i'); c.className = 'chip'; c.style.background = hex(DM.PAINTS[p].hex); return c; };

  // ---- Party wiring ----
  const N = DM.net; let lob = null;
  N.on.lobby = l => { lob = l; if (race && race.mode === 'party') { for (const p of race.P.slice()) if (!l.ps.some(q => q.id === p.id)) { DM.dispose(p.mesh); race.P.splice(race.P.indexOf(p), 1); } } drawLobby(); if (!race && screen === 'party') go('lobby'); if (!race && worldIdx !== l.track) { setWorld(l.track); showcase(); } };
  N.on.error = m => { lob = null; endRace(); toMenu('party'); $('party-msg').textContent = m; };
  N.on.go = g => { if (!g.ps.some(p => p.id === N.me)) return; begin('party', g.track, g.laps, g.ps.map(p => ({ id: p.id, look: p, me: p.id === N.me }))); };
  N.on.world = w => { if (!race || race.mode !== 'party') return; const t = performance.now(); for (const s of w) { const p = race.P.find(q => q.id === s[0]); if (!p || p.me) continue; p.net = { x: s[1], z: s[2], h: s[3], vx: s[4], vz: s[5], steer: s[6], d: s[7], sc: s[8], fl: s[9], t }; } };
  N.on.done = d => { const p = race && race.P.find(q => q.id === d.id); if (p && !p.me) p.f = d.f; };
  N.on.emote = e => { const p = race && race.P.find(q => q.id === e.id); if (!p) return; if (p.me) say(DM.EMOTES[e.e], 1); else { popBubble(p); p.bubble = DM.nameTag(DM.EMOTES[e.e]); p.bubble.position.y = 3.9; p.mesh.add(p.bubble); p.bubbleEnd = performance.now() + 2500; } };
  N.on.results = l => { if (race && race.mode === 'party') results(l.map(r => Object.assign({ me: r.id === N.me }, r))); };
  function popBubble(p) { if (!p.bubble) return; p.mesh.remove(p.bubble); p.bubble.material.map.dispose(); p.bubble.material.dispose(); p.bubble = null; }
  let lastEmote = 0; function emote(i) { if (performance.now() - lastEmote < 900) return; lastEmote = performance.now(); N.send({ t: 'e', e: i }); }
  function sendState() { const c = race.me.car, i = race.me.inp, r = v => +v.toFixed(2); N.send({ t: 's', s: [r(c.x), r(c.z), +c.h.toFixed(3), r(c.vx), r(c.vz), r(c.steer), r(c.dist), Math.round(c.score), (i.brake ? 1 : 0) | (c.boosting ? 2 : 0) | (i.drift ? 4 : 0)] }); }
  function remote(p, dt) {
    const n = p.net, c = p.car; if (!n) return; const age = Math.min(0.35, (performance.now() - n.t) / 1000 + 0.05), x = n.x + n.vx * age, z = n.z + n.vz * age;
    const far = Math.hypot(x - c.x, z - c.z) > 18, k = far ? 1 : Math.min(1, dt * 11);
    c.x += n.vx * dt * (far ? 0 : 1); c.z += n.vz * dt * (far ? 0 : 1); c.x += (x - c.x) * k; c.z += (z - c.z) * k; c.h += DM.wrap(n.h - c.h) * (far ? 1 : Math.min(1, dt * 13));
    c.vx = n.vx; c.vz = n.vz; c.speed = Math.hypot(n.vx, n.vz); c.steer = n.steer; c.dist = n.d + c.speed * age; c.score = n.sc; c.boosting = !!(n.fl & 2);
    c.slip = c.speed > 3 ? DM.wrap(Math.atan2(n.vx, n.vz) - c.h) : 0; if (Math.abs(c.slip) > 1.6) c.slip = 0; p.inp = { brake: n.fl & 1, drift: n.fl & 4, steer: n.steer };
  }

  // ---- Per-frame visuals ----
  function dress(p, dt) {
    const c = p.car, as = Math.abs(c.slip); p.mesh.userData.pose(c, dt, c.steer, p.inp.brake, c.boosting);
    const sliding = (as > 0.2 && c.speed > 8) || (p.inp.drift && c.speed > 8), fx = Math.sin(c.h), fz = Math.cos(c.h), bk = p.mesh.userData.back + 0.75;
    [[.85, 'a'], [-.85, 'b']].forEach(([s, k]) => {
      const w = [c.x + fx * bk + fz * s, c.z + fz * bk - fx * s];
      if (sliding) { if (p.last[k]) { const d = Math.hypot(w[0] - p.last[k][0], w[1] - p.last[k][1]); if (d > 0.7) { if (d < 6) skids.lay(p.last[k], w); p.last[k] = w; } } else p.last[k] = w; if (Math.random() < dt * (18 + as * 26)) smoke.puff(w[0], w[1], c.vx, c.vz, DM.SMOKES[p.look.k].hex, 0.7 + as * 0.7); } else p.last[k] = null;
    });
    if (p.bubble && performance.now() > p.bubbleEnd) popBubble(p);
  }
  function chase(dt) {
    const c = race.me.car, vh = c.speed > 5 ? c.h + clamp(DM.wrap(Math.atan2(c.vx, c.vz) - c.h), -1, 1) * 0.55 : c.h, back = 7.2 + c.speed * 0.045, k = Math.min(1, dt * 7);
    const tx = c.x - Math.sin(vh) * back, tz = c.z - Math.cos(vh) * back;
    camPos.x += c.vx * dt * 0.86 + (tx - camPos.x) * k; camPos.z += c.vz * dt * 0.86 + (tz - camPos.z) * k; camPos.y += (3.3 + c.speed * 0.012 - camPos.y) * k;
    camAim.set(c.x + Math.sin(vh) * 5, 1.1, c.z + Math.cos(vh) * 5); shake *= Math.exp(-dt * 7);
    cam.position.set(camPos.x + (Math.random() - .5) * shake, camPos.y + (Math.random() - .5) * shake, camPos.z + (Math.random() - .5) * shake); cam.lookAt(camAim);
    const f = 60 + Math.min(16, c.speed * 0.26) + (c.boosting ? 7 : 0) + (innerHeight > innerWidth ? 14 : 0); cam.fov += (f - cam.fov) * Math.min(1, dt * 4); cam.updateProjectionMatrix();
  }

  // ---- HUD ----
  let base, mt, comboHide; const mc = $('map').getContext('2d');
  function drawMapBase() {
    const xs = path.x, zs = path.z, a = Math.min(...xs), b = Math.max(...xs), c = Math.min(...zs), d = Math.max(...zs), s = 132 / Math.max(b - a, d - c); mt = (x, z) => [75 - (x - (a + b) / 2) * s, 75 - (z - (c + d) / 2) * s];
    base = document.createElement('canvas'); base.width = base.height = 150; const g = base.getContext('2d'); g.lineJoin = 'round';
    for (const [w, col] of [[9, 'rgba(16,34,43,.8)'], [4.5, '#fff6e6']]) { g.beginPath(); for (let i = 0; i < path.N; i += 3) { const p = mt(xs[i], zs[i]); i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); } g.closePath(); g.lineWidth = w; g.strokeStyle = col; g.stroke(); }
  }
  function flash(t, m) { $('cpts').textContent = t; $('cmult').textContent = m; $('combo').className = 'combo on'; clearTimeout(comboHide); comboHide = setTimeout(() => { $('combo').className = 'combo'; }, 900); }
  let slow = 0;
  function hud(dt) {
    const R = race, c = R.me.car; $('kmh').textContent = Math.round(c.speed * 3.6); $('boost').style.transform = 'scaleX(' + c.boost.toFixed(3) + ')';
    $('time').textContent = fmt(Math.max(0, R.mode === 'trial' ? R.t - R.lapStart : R.me.f != null ? R.me.f : R.t));
    if (c.combo > 40) flash(commas(c.combo), '×' + c.mult);
    slow += dt; if (slow < 0.12) return; slow = 0;
    if (!gotKey && !useTouch && R.t > 2.5) $('nokeys').hidden = false;
    $('score').textContent = commas(c.score);
    const o = R.P.slice().sort((a, b) => (a.f == null) - (b.f == null) || (a.f != null ? a.f - b.f : b.car.dist - a.car.dist)), i = o.indexOf(R.me) + 1;
    if (R.mode === 'trial') { $('pos').textContent = ''; $('lap').textContent = 'Lap ' + (R.lapNo + 1); }
    else { const sm = document.createElement('small'); sm.textContent = '/' + o.length; $('pos').replaceChildren(String(i), sm); $('lap').textContent = 'Lap ' + clamp(Math.floor(c.dist / path.length) + 1, 1, R.laps) + ' of ' + R.laps;
      $('board').replaceChildren(...o.map(p => { const li = document.createElement('li'); if (p.me) li.className = 'me'; li.append(chip(p.look.p), DM.nameOf(p.look.n)); return li; })); }
    if (c.wrong && c.speed > 4 && R.me.f == null) say('Wrong way', 0.4);
    mc.clearRect(0, 0, 150, 150); mc.drawImage(base, 0, 0); for (const p of o.slice().reverse()) { const q = mt(p.car.x, p.car.z); mc.beginPath(); mc.arc(q[0], q[1], p.me ? 6 : 4.5, 0, 7); mc.fillStyle = hex(DM.PAINTS[p.look.p].hex); mc.fill(); mc.lineWidth = p.me ? 2.5 : 1; mc.strokeStyle = p.me ? '#ffd23c' : '#10222b'; mc.stroke(); }
  }

  // ---- Main loop ----
  const H = 1 / 120;
  function frame(dt) {
    if (race && !race.over) {
      const R = race;
      if (!(R.paused && R.mode !== 'party')) {
        const was = R.t; if (R.mode === 'party') R.t = (performance.now() - R.start) / 1000; else R.t += dt;
        const n = Math.ceil(-R.t); if (R.t < 0 && n < R.beat && n <= 3) { R.beat = n; say(String(n), 0.9); DM.sound.beep(440, 0.18, 0.35); }
        if (was < 0 && R.t >= 0) { say('Go!', 0.9); DM.sound.beep(880, 0.5, 0.4); }
        R.acc = Math.min(R.acc + dt, 0.25); while (R.acc >= H) { step(H); R.acc -= H; }
        for (const p of R.P) { if (!p.me && !p.bot) remote(p, dt); dress(p, dt); }
        if (R.mode === 'party') { R.net += dt; if (R.net > 0.066) { R.net = 0; if (R.t > -1) sendState(); } }
        if (R.gm) { const t = (R.t - R.lapStart) * 10, i = Math.floor(t), a = R.ghost[i], b = R.ghost[i + 1]; R.gm.visible = !!(a && b && R.t > 0); if (R.gm.visible) { const u = t - i; R.gm.userData.pose({ x: a[0] + (b[0] - a[0]) * u, z: a[1] + (b[1] - a[1]) * u, h: a[2] + DM.wrap(b[2] - a[2]) * u, speed: 20 }, dt, 0); } }
        const c = R.me.car, q = R.me.inp; DM.sound.drive(c.speed, R.t < 0 ? (input().gas ? 0.8 : 0) : q.gas || 0, Math.abs(c.slip), c.boosting); chase(dt); hud(dt);
      }
    } else {
      const c = race ? race.me.car : show.position; orbit += dt * 0.16; const r = 7.4 + (innerHeight > innerWidth ? 3 : 0);
      cam.position.set(c.x + Math.sin(orbit) * r, 2.5, c.z + Math.cos(orbit) * r); cam.lookAt(c.x, 0.7, c.z); if (cam.fov !== 48) { cam.fov = 48; cam.updateProjectionMatrix(); }
    }
    smoke.update(dt);
  }
  let prev = 0, fa = 0, fn = 0;
  function loop(t) {
    requestAnimationFrame(loop); const raw = (t - prev) / 1000; prev = t; const dt = clamp(raw, 0.001, 0.1);
    frame(dt); gl.render(scene, cam);
    // Slow computer? Quietly lower the resolution until it runs smoothly.
    if (raw < 0.25) { fa += raw; if (++fn >= 70) { if (fa / fn > 0.024 && ratio > 0.55) { ratio = Math.max(0.55, ratio * 0.8); size(); } fa = fn = 0; } }
  }

  // ---- Menus ----
  function go(s) { screen = s; for (const n of ['home', 'garage', 'party', 'lobby', 'help', 'results']) $('s-' + n).hidden = n !== s; if (s === 'garage') garage(); if (s === 'home') pickers(); }
  function toMenu(s) { $('hud').hidden = true; $('pause').hidden = true; $('menu').hidden = false; endRace(); setWorld(lob ? lob.track : save.track); showcase(); size(); go(s); }
  function trackSvg(t) { const p = DM.buildPath(t), xs = p.x.map(v => -v), zs = p.z.map(v => -v), a = Math.min(...xs) - 12, b = Math.min(...zs) - 12; let d = ''; for (let i = 0; i < p.N; i += 5) d += (i ? 'L' : 'M') + xs[i].toFixed(0) + ' ' + zs[i].toFixed(0); return '<svg aria-hidden="true" viewBox="' + [a, b, Math.max(...xs) - a + 12, Math.max(...zs) - b + 12].map(v => v.toFixed(0)).join(' ') + '"><path d="' + d + 'Z"/></svg>'; }
  function trackButtons(box, cur, fn) { if (!box.children.length) DM.TRACKS.forEach((t, i) => { const b = document.createElement('button'); b.innerHTML = trackSvg(t); b.append(t.name); b.onclick = () => fn(i); box.append(b); }); [...box.children].forEach((b, i) => b.setAttribute('aria-pressed', i === cur)); }
  function pickers() { trackButtons($('tracks'), save.track, i => { save.track = i; store(); setWorld(i); showcase(); pickers(); }); const t = DM.TRACKS[save.track], b = save.best[t.id]; $('track-blurb').textContent = t.blurb + (b ? ' Your best lap: ' + fmt(b) + '.' : ''); }
  function drawLobby() {
    if (!lob) return; const l = lob; $('lobbycode').textContent = l.code; $('hostbox').hidden = !l.host;
    $('players').replaceChildren(...l.ps.map((p, i) => { const li = document.createElement('li'), e = document.createElement('em'); e.textContent = (i === 0 ? 'Host' : '') + (p.id === l.you ? (i === 0 ? ', you' : 'You') : ''); li.append(chip(p.p), DM.nameOf(p.n), e); return li; }));
    if (l.host) { trackButtons($('lobbytracks'), l.track, i => N.setRace({ track: i })); $('laps').replaceChildren(...[1, 3, 5].map(n => { const b = document.createElement('button'); b.className = 'plain' + (n === l.laps ? ' on' : ''); b.textContent = n + (n > 1 ? ' laps' : ' lap'); b.onclick = () => N.setRace({ laps: n }); return b; })); }
    $('startbtn').disabled = l.ps.length < 2 || l.racing;
    $('lobby-msg').textContent = l.racing ? 'A race is on. You\'ll be in the next one.' : l.ps.length < 2 ? 'Send your friends the link or the code. You need at least 2 players. Keep this tab open, because the party runs on your device.' : l.host ? '' : DM.TRACKS[l.track].name + ', ' + l.laps + (l.laps > 1 ? ' laps' : ' lap') + '. Waiting for the host to start.';
  }
  function garage() {
    $('coins').textContent = commas(save.coins); $('myname').value = DM.nameOf(save.n);
    $('bodies').replaceChildren(...DM.BODIES.map((n, i) => { const b = document.createElement('button'); b.className = 'plain' + (i === save.b ? ' on' : ''); b.textContent = n; b.onclick = () => { save.b = i; changed(); }; return b; }));
    const fill = (box, list, key) => $(box).replaceChildren(...list.map((it, i) => { const id = key + i, own = !it.cost || save.own.includes(id), b = document.createElement('button'); b.style.backgroundColor = hex(it.hex); b.title = it.name; b.setAttribute('aria-label', it.name + (own ? '' : ', ' + it.cost + ' coins')); b.setAttribute('aria-pressed', save[key] === i); if (!own) { const s = document.createElement('span'); s.textContent = it.cost; b.append(s); }
      b.onclick = () => { if (!own) { if (save.coins < it.cost) { $('shop-msg').textContent = it.name + ' costs ' + it.cost + ' coins. You need ' + (it.cost - save.coins) + ' more.'; return; } save.coins -= it.cost; save.own.push(id); } save[key] = i; $('shop-msg').textContent = it.name + (own ? ' picked.' : ' unlocked!'); changed(); }; return b; }));
    fill('paints', DM.PAINTS, 'p'); fill('smokes', DM.SMOKES, 'k');
  }
  function changed() { store(); garage(); showcase(); N.setLook(look()); }

  const act = {
    bots, trial() { begin('trial', save.track, 1e9, [{ look: look(), me: true }]); }, party() { $('party-msg').textContent = 'Parties hold up to 8 players.'; go('party'); }, garage() { go('garage'); }, help() { go('help'); },
    back() { go(lob && screen === 'garage' ? 'lobby' : 'home'); }, shuffle() { save.n = [Math.floor(Math.random() * DM.ADJ.length), Math.floor(Math.random() * DM.NOUN.length)]; changed(); },
    create() { $('party-msg').textContent = 'Starting your party…'; N.host(look()); }, leave() { N.leave(); lob = null; toMenu('home'); }, start() { N.go(); },
    copy() { const u = location.origin === 'null' || location.protocol === 'file:' ? lob.code : location.origin + location.pathname + '?party=' + lob.code, b = $('copybtn'), ok = () => { b.textContent = 'Copied!'; setTimeout(() => { b.textContent = 'Copy invite link'; }, 1500); }, no = () => { b.textContent = u; }; navigator.clipboard ? navigator.clipboard.writeText(u).then(ok, no) : no(); },
    again() { if (race && race.mode === 'party') toMenu(lob ? 'lobby' : 'party'); else bots(); }, exit() { if (race && race.mode === 'party') act.leave(); else toMenu('home'); },
    pause() { if (!race || race.over) return; race.paused = true; release(); $('pause').hidden = false; $('pause-note').textContent = race.mode === 'party' ? 'Your friends are still racing!' : ''; $('soundbtn').textContent = 'Sound: ' + (DM.sound.muted ? 'off' : 'on'); if (race.mode !== 'party') DM.sound.quiet(); },
    resume() { if (race) race.paused = false; $('pause').hidden = true; grab(); }, buttons() { useTouch = true; $('nokeys').hidden = true; if (race && race.paused) act.resume(); touchUI(); }, sound() { $('soundbtn').textContent = 'Sound: ' + (DM.sound.toggle() ? 'off' : 'on'); },
    quit() { if (race && race.mode === 'party') act.leave(); else toMenu('home'); }
  };
  document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b && !b.disabled) act[b.dataset.act](); });
  function join(c) { c = c.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (c.length !== 5) { $('party-msg').textContent = 'Party codes have 5 letters and numbers.'; return; } $('party-msg').textContent = 'Joining ' + c + '…'; N.join(c, look()); }
  $('joinform').addEventListener('submit', e => { e.preventDefault(); join($('code').value); });
  $('myname').addEventListener('change', () => { const t = DM.cleanName($('myname').value); if (t !== DM.nameOf(save.n)) save.n = t ? [save.n[0], save.n[1], t] : [Math.floor(Math.random() * DM.ADJ.length), Math.floor(Math.random() * DM.NOUN.length)]; changed(); });
  $('myname').addEventListener('keydown', e => { if (e.key === 'Enter') $('myname').blur(); });
  DM.EMOTES.forEach((t, i) => { const b = document.createElement('button'); b.textContent = t; b.onclick = () => { emote(i); b.blur(); }; $('emotes').append(b); });

  setWorld(save.track); showcase(); size(); go('home'); store();
  const inv = new URLSearchParams(location.search).get('party');
  if (inv) { go('party'); $('code').value = inv.slice(0, 5).toUpperCase(); $('party-msg').textContent = 'You\'ve been invited! Press Join.'; try { history.replaceState(null, '', location.pathname); } catch (e) {} }
  DM.debug = { get race() { return race; }, frame, render() { gl.render(scene, cam); }, keys, go, save, begin, bots };
  if (!DM.config.manual) requestAnimationFrame(t => { prev = t; loop(t); });
})();
