// ============================================================
//  Ses motoru - tamamen sentezlenmiş (dış dosya gerekmez)
// ============================================================
(function () {
  let ctx = null, master = null, enabled = true, lastPlay = {};
  function ensure() {
    if (!ctx) {
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        master = ctx.createGain(); master.gain.value = 0.35; master.connect(ctx.destination);
      } catch (e) { return null; }
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }
  function throttle(name, ms) {
    const now = performance.now();
    if (lastPlay[name] && now - lastPlay[name] < ms) return true;
    lastPlay[name] = now; return false;
  }
  function tone(freq, dur, type = 'sine', vol = 0.3, slideTo = null, delay = 0) {
    const c = ensure(); if (!c || !enabled) return;
    const t = c.currentTime + delay;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
  }
  let noiseBuf = null;
  function noise(dur, vol = 0.3, filterFreq = 1200, type = 'lowpass', delay = 0) {
    const c = ensure(); if (!c || !enabled) return;
    if (!noiseBuf) {
      noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const t = c.currentTime + delay;
    const s = c.createBufferSource(); s.buffer = noiseBuf;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.value = filterFreq;
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + dur + 0.05);
  }
  const S = {
    unlock() { ensure(); },
    isLocked() { return !ctx || ctx.state !== 'running'; },
    setEnabled(v) { enabled = !!v; },
    hit() { if (throttle('hit', 60)) return; noise(0.08, 0.15, 2500, 'bandpass'); },
    sword() { if (throttle('sword', 90)) return; tone(900 + Math.random() * 300, 0.07, 'triangle', 0.08, 400); },
    arrow() { if (throttle('arrow', 70)) return; noise(0.12, 0.06, 4000, 'highpass'); },
    spawn() { if (throttle('spawn', 80)) return; tone(520, 0.12, 'sine', 0.12, 780); },
    enemySpawn() { if (throttle('espawn', 120)) return; tone(160, 0.2, 'sawtooth', 0.06, 90); },
    castleHit() { if (throttle('chit', 120)) return; noise(0.32, 0.28, 420); tone(72, 0.3, 'sine', 0.26, 32); noise(0.14, 0.14, 1900, 'bandpass', 0.02); },
    explosion() { if (throttle('expl', 90)) return; noise(0.95, 0.52, 650); tone(54, 0.72, 'sine', 0.42, 22); noise(0.25, 0.2, 2200, 'bandpass', 0.03); },
    thunder() { if (throttle('thunder', 110)) return; noise(0.9, 0.45, 3000); noise(1.2, 0.35, 300, 'lowpass', 0.05); },
    heal() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.35, 'sine', 0.12, null, i * 0.07)); },
    shield() { tone(300, 0.6, 'triangle', 0.12, 900); tone(450, 0.6, 'sine', 0.08, 1200, 0.05); },
    roar() { tone(110, 0.9, 'sawtooth', 0.18, 55); noise(0.9, 0.2, 400); },
    holy() { [392, 523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.8, 'sine', 0.13, null, i * 0.09)); },
    doom() { [220, 207, 196, 174, 146].forEach((f, i) => tone(f, 0.7, 'sawtooth', 0.12, f * 0.7, i * 0.14)); noise(1.5, 0.35, 250, 'lowpass', 0.5); },
    join() { if (throttle('join', 150)) return; tone(880, 0.08, 'sine', 0.08); tone(1320, 0.1, 'sine', 0.07, null, 0.06); },
    gift() { if (throttle('gift', 100)) return; tone(1046, 0.12, 'triangle', 0.1); tone(1568, 0.18, 'triangle', 0.09, null, 0.08); },
    horn() {
      tone(196, 0.55, 'sawtooth', 0.12);
      tone(294, 0.65, 'triangle', 0.11, null, 0.18);
      tone(392, 0.8, 'sawtooth', 0.10, null, 0.36);
    },
    throneSteal() {
      if (throttle('throne', 400)) return;
      [392, 523, 659, 784].forEach((f, i) => {
        tone(f, 0.38, 'triangle', 0.13, null, i * 0.075);
        tone(f * 2, 0.25, 'sine', 0.05, null, i * 0.075);
      });
    },
    bossHorn() {
      if (throttle('bosshorn', 800)) return;
      tone(98, 1.15, 'sawtooth', 0.18, 78);
      tone(65, 1.25, 'triangle', 0.22, 46, 0.08);
      noise(0.9, 0.28, 280, 'lowpass', 0.12);
      tone(55, 0.45, 'sine', 0.3, 28, 0.25);
    },
    frenzy() {
      if (throttle('frenzy', 800)) return;
      [440, 554, 659, 880].forEach((f, i) => tone(f, 0.45, i % 2 ? 'sawtooth' : 'triangle', 0.11, f * 1.04, i * 0.06));
    },
    milestone() {
      if (throttle('milestone', 300)) return;
      [659, 880, 1175, 1568].forEach((f, i) => tone(f, 0.28, 'triangle', 0.1, null, i * 0.055));
    },
    win() { [523, 659, 784, 1046, 784, 1046].forEach((f, i) => tone(f, 0.3, 'square', 0.07, null, i * 0.14)); },
    lose() { [392, 349, 311, 262].forEach((f, i) => tone(f, 0.45, 'sawtooth', 0.09, null, i * 0.22)); },
    tick() { tone(1200, 0.05, 'square', 0.05); },
    alarm() { if (throttle('alarm', 1500)) return; tone(660, 0.18, 'square', 0.06); tone(520, 0.18, 'square', 0.06, null, 0.2); },
  };
  window.SFX = S;
})();
