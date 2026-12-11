// Original SchoolWorld soundtrack: "After School", 8-bar 76 BPM lofi loop.
const BEAT = 60 / 76;
const STEP = BEAT / 4;
const BARS = [
  [48, [60, 64, 67, 71], [[3, 76], [10, 74]]],
  [47, [59, 62, 65, 69], [[2, 72], [11, 69]]],
  [45, [57, 60, 64, 67], [[6, 72], [12, 76]]],
  [43, [55, 58, 62, 65], [[3, 77], [10, 74]]],
  [41, [57, 60, 64, 67], [[3, 72], [9, 69]]],
  [40, [55, 59, 62, 67], [[6, 67], [12, 71]]],
  [38, [53, 57, 60, 64], [[3, 72], [10, 74]]],
  [43, [55, 59, 62, 65], [[6, 69], [13, 71]]]
];
const hz = midi => 440 * 2 ** ((midi - 69) / 12);

// Listening level (before the gentle limiter). ~3.3x louder than the old 0.24.
const LEVEL = 0.8;
// The header "ปิดเสียง" button ducks the music to this fraction instead of stopping it.
const DUCK = 0.0;

export function setupLofi(button) {
  if (!button) return;
  const Audio = window.AudioContext || window.webkitAudioContext;
  let ctx, master, tint, limiter, pianoWave, noise, timer, watchdog;
  let next = 0, step = 0, token = 0, playing = false, starting = false;
  let ducked = false, suspendedByPage = false;
  let userDisabled = false, armed = false;
  const live = new Set();

  function targetLevel() { return ducked ? LEVEL * DUCK : LEVEL; }
  function status(label, title) {
    button.textContent = label ?? (playing ? 'Lo-fi: เปิด' : 'Lo-fi: ปิด');
    button.setAttribute('aria-pressed', String(playing));
    button.title = title ?? (playing ? 'ปิดเพลงประกอบ' : 'เปิดเพลงประกอบ');
    button.disabled = !Audio;
  }
  function preferPlaybackSession() {
    // iOS 16.4+: route Web Audio through the "playback" session so the music
    // is still heard when the iPhone silent switch is on.
    try {
      if (navigator.audioSession && navigator.audioSession.type !== 'playback') navigator.audioSession.type = 'playback';
    } catch { /* not supported */ }
  }
  function initialize() {
    ctx = new Audio();
    master = ctx.createGain();
    master.gain.value = 0;
    tint = ctx.createBiquadFilter();
    tint.type = 'lowpass';
    tint.frequency.value = 4000;
    tint.Q.value = 0.15;
    // Gentle glue/limiter so chords + kick + melody stay warm and never clip.
    limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -14;
    limiter.knee.value = 18;
    limiter.ratio.value = 4;
    limiter.attack.value = 0.006;
    limiter.release.value = 0.22;
    tint.connect(master).connect(limiter).connect(ctx.destination);
    pianoWave = ctx.createPeriodicWave(new Float32Array(5), Float32Array.of(0, 1, 0.18, 0.07, 0.025));
    noise = ctx.createBuffer(1, Math.round(ctx.sampleRate * 0.22), ctx.sampleRate);
    const buffer = noise.getChannelData(0);
    let seed = 7141;
    for (let i = 0; i < buffer.length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      buffer[i] = seed / 2147483648 - 1;
    }
    ctx.addEventListener?.('statechange', () => {
      if (playing && ctx.state === 'running') resync();
    });
  }
  function envelope(t, volume, length, attack = 0.02) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(volume, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + length);
    g.connect(tint);
    return g;
  }
  function startSource(source, g, t, length, effect) {
    if (effect) source.connect(effect).connect(g);
    else source.connect(g);
    const nodes = {source, g, effect};
    live.add(nodes);
    source.onended = () => {
      live.delete(nodes);
      source.disconnect();
      effect?.disconnect();
      g.disconnect();
    };
    source.start(t);
    source.stop(t + length);
  }
  function note(midi, t, volume, length, keys = false) {
    const source = ctx.createOscillator();
    if (keys) source.setPeriodicWave(pianoWave);
    source.frequency.value = hz(midi);
    startSource(source, envelope(t, volume, length), t, length);
  }
  function kick(t, accent) {
    const source = ctx.createOscillator();
    source.frequency.setValueAtTime(113, t);
    source.frequency.exponentialRampToValueAtTime(48, t + 0.105);
    startSource(source, envelope(t, accent, 0.22, 0.008), t, 0.22);
  }
  function brush(t, snare, volume) {
    const source = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    const length = snare ? 0.15 : 0.048;
    source.buffer = noise;
    filter.type = 'bandpass';
    filter.frequency.value = snare ? 1420 : 2900;
    filter.Q.value = snare ? 0.85 : 1.35;
    startSource(source, envelope(t, volume, length, 0.006), t, length, filter);
  }
  function sequence(index, when) {
    const phase = index % 16;
    const [root, chord, melody] = BARS[Math.floor(index / 16) % BARS.length];
    const t = when + (phase % 2 ? STEP * 0.2 : 0);
    if (phase === 0 || phase === 10) {
      chord.forEach((midi, i) => note(midi, t + i * 0.013, phase ? 0.07 : 0.1, phase ? 0.88 : 1.62, true));
    }
    if (phase === 0 || phase === 8) note(root - (phase === 0 ? 12 : 5), t + 0.012, phase ? 0.2 : 0.26, 0.66);
    if (phase === 0 || phase === 7 || phase === 10) kick(t, phase ? 0.26 : 0.36);
    if (phase === 4 || phase === 12) brush(t + 0.017, true, 0.26);
    if (phase % 2 === 0 || phase === 15) brush(t + 0.025, false, phase % 4 === 2 ? 0.12 : 0.065);
    for (const [beat, pitch] of melody) if (phase === beat) note(pitch, t, 0.14, 0.73, true);
  }
  function resync() {
    if (!ctx) return;
    const now = ctx.currentTime;
    if (next < now - 0.05 || next > now + 1) next = now + 0.045;
  }
  function schedule() {
    if (!playing || !ctx) return;
    if (ctx.state !== 'running') { recover(); return; }
    const now = ctx.currentTime;
    if (next < now - 0.18) next = now + 0.045;
    while (next < now + 0.15) {
      sequence(step++, next);
      next += STEP;
    }
  }
  function recover() {
    // Context got suspended/interrupted (tab switch, phone call, iOS). Try to resume.
    if (!playing || !ctx || ctx.state === 'running' || ctx.state === 'closed') return;
    if (document.visibilityState === 'hidden') return;
    ctx.resume().then(() => { if (playing && ctx.state === 'running') resync(); }).catch(() => {});
  }
  function begin(attempt) {
    if (token !== attempt) return;
    starting = false;
    if (!playing) {
      playing = true;
      step = 0;
      next = ctx.currentTime + 0.06;
      window.clearInterval(timer);
      timer = window.setInterval(schedule, 38);
      window.clearInterval(watchdog);
      watchdog = window.setInterval(recover, 1500);
    }
    const at = ctx.currentTime;
    master.gain.cancelScheduledValues(at);
    master.gain.setTargetAtTime(targetLevel(), at, 0.12);
    schedule();
    status();
  }
  // Must be called synchronously from a user gesture (click / form submit / key press).
  function start({auto = false} = {}) {
    if (!Audio) return Promise.resolve(false);
    if (auto && userDisabled) return Promise.resolve(false);
    armed = true;
    if (playing) { recover(); return Promise.resolve(true); }
    if (starting) return Promise.resolve(false);
    const attempt = ++token;
    starting = true;
    let resumed;
    try {
      preferPlaybackSession();
      if (!ctx) initialize();
      // Call resume() before any await so Safari/iOS unlocks the context.
      resumed = ctx.state === 'running' ? Promise.resolve() : ctx.resume();
    } catch {
      starting = false;
      status('ลองเปิด Lo-fi ใหม่', 'เริ่มเสียงไม่สำเร็จ ลองกดใหม่');
      return Promise.resolve(false);
    }
    status();
    return Promise.resolve(resumed).then(() => {
      if (token !== attempt) return false;
      begin(attempt);
      return true;
    }, () => {
      if (token !== attempt) return false;
      starting = false;
      status();
      return false;
    }).then(ok => {
      if (token === attempt && ok && ctx.state !== 'running') recover();
      return ok;
    });
  }
  function stop() {
    token++;
    starting = false;
    if (playing) {
      playing = false;
      window.clearInterval(timer);
      window.clearInterval(watchdog);
      const at = ctx.currentTime;
      master.gain.cancelScheduledValues(at);
      master.gain.setTargetAtTime(0, at, 0.018);
      for (const {source} of live) { try { source.stop(at + 0.075); } catch { /* already stopped */ } }
    }
    status();
  }
  function setMuted(value) {
    ducked = Boolean(value);
    if (playing && ctx) {
      const at = ctx.currentTime;
      master.gain.cancelScheduledValues(at);
      master.gain.setTargetAtTime(targetLevel(), at, 0.06);
    }
  }
  function remember(off) { userDisabled = off; }

  if (!Audio) {
    status('Lo-fi ใช้ไม่ได้', 'เบราว์เซอร์นี้ไม่รองรับเสียง');
    return {start: async () => false, stop() {}, setMuted() {}};
  }
  status();
  button.addEventListener('click', () => {
    if (playing || starting) {
      remember(true);
      stop();
      return;
    }
    remember(false);
    start();
  });
  // If the browser still refused to start audio (no gesture yet), the next
  // tap/key press anywhere starts it, unless the user turned Lo-fi off.
  const gestureRetry = () => {
    if (playing && ctx && ctx.state !== 'running') recover();
    else if (!playing && armed && !userDisabled) start({auto: true});
  };
  document.addEventListener('pointerdown', gestureRetry, {passive: true});
  document.addEventListener('keydown', gestureRetry);
  document.addEventListener('touchend', gestureRetry, {passive: true});
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') recover();
  });
  window.addEventListener('pageshow', recover);
  window.addEventListener('focus', recover);
  window.addEventListener('pagehide', () => {
    // Keep the playing state so returning to the page (bfcache) can resume.
    if (playing && ctx) { suspendedByPage = true; ctx.suspend().catch(() => {}); }
  });
  window.addEventListener('pageshow', () => {
    if (suspendedByPage) { suspendedByPage = false; recover(); }
  });
  return {start, stop, setMuted, isPlaying: () => playing};
}
