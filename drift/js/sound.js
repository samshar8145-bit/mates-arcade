// All sound is made in code, so there are no audio files to load.
DM.sound = (function () {
  let ctx, out, e1, e2, eg, lp, sg, bg, muted = false; try { muted = localStorage.getItem('dm-mute') === '1'; } catch (e) {}
  function start() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    ctx = new A(); out = ctx.createGain(); out.gain.value = muted ? 0 : 0.5; out.connect(ctx.destination);
    lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 500; eg = ctx.createGain(); eg.gain.value = 0; lp.connect(eg); eg.connect(out);
    e1 = ctx.createOscillator(); e1.type = 'sawtooth'; e2 = ctx.createOscillator(); e2.type = 'square'; const g2 = ctx.createGain(); g2.gain.value = 0.4; e1.connect(lp); e2.connect(g2); g2.connect(lp); e1.start(); e2.start();
    const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const noise = (type, f, q) => { const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = ctx.createGain(); g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(out); s.start(); return g; };
    sg = noise('bandpass', 1050, 3); bg = noise('highpass', 1800, 0.5);
  }
  const set = (p, v) => p.setTargetAtTime(v, ctx.currentTime, 0.05);
  // Sound problems must never stop the game from working.
  const safe = o => { for (const k of ['start', 'drive', 'quiet', 'beep', 'thud', 'toggle']) { const f = o[k]; o[k] = function () { try { return f.apply(o, arguments); } catch (e) { return k === 'toggle' ? muted : undefined; } }; } return o; };
  return safe({
    start,
    drive(speed, gas, slip, boost) { if (!ctx) return; const gear = speed < 12 ? speed / 12 : speed < 24 ? 0.35 + (speed - 12) / 12 * 0.65 : 0.45 + Math.min(1, (speed - 24) / 22) * 0.55, f = 46 + gear * 118; set(e1.frequency, f); set(e2.frequency, f * 0.502); set(lp.frequency, 260 + gas * 700 + gear * 500); set(eg.gain, 0.1 + gas * 0.09); set(sg.gain, Math.max(0, Math.min(0.24, (slip - 0.2) * 0.5)) * (speed > 7 ? 1 : 0)); set(bg.gain, boost ? 0.1 : 0); },
    quiet() { if (ctx) for (const g of [eg, sg, bg]) set(g.gain, 0); },
    beep(f, len, vol) { if (!ctx) return; const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(vol || 0.3, ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + len); o.connect(g); g.connect(out); o.start(); o.stop(ctx.currentTime + len); },
    thud(v) { this.beep(70 + Math.random() * 25, 0.22, Math.min(0.7, v * 0.05)); },
    toggle() { muted = !muted; try { localStorage.setItem('dm-mute', muted ? '1' : '0'); } catch (e) {} if (out) out.gain.value = muted ? 0 : 0.5; return muted; },
    get muted() { return muted; }
  });
})();
