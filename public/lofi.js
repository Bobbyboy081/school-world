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

export function setupLofi(button) {
  if (!button) return;
  const Audio = window.AudioContext || window.webkitAudioContext;
  let ctx, master, tint, pianoWave, noise, timer;
  let next = 0, step = 0, token = 0, playing = false, starting = false;
  const live = new Set();
  function status(label, title) {
    button.textContent = label ?? (playing ? 'Lo-fi: เปิด' : 'Lo-fi: ปิด');
    button.setAttribute('aria-pressed', String(playing));
    button.title = title ?? (playing ? 'ปิดเพลงประกอบ' : 'เปิดเพลงประกอบ');
    button.disabled = !Audio || starting;
  }
  function initialize() {
    ctx = new Audio();
    master = ctx.createGain();
    master.gain.value = 0;
    tint = ctx.createBiquadFilter();
    tint.type = 'lowpass';
    tint.frequency.value = 3300;
    tint.Q.value = 0.15;
    tint.connect(master).connect(ctx.destination);
    pianoWave = ctx.createPeriodicWave(new Float32Array(5), Float32Array.of(0, 1, 0.18, 0.07, 0.025));
    noise = ctx.createBuffer(1, Math.round(ctx.sampleRate * 0.22), ctx.sampleRate);
    const buffer = noise.getChannelData(0);
    let seed = 7141;
    for (let i = 0; i < buffer.length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      buffer[i] = seed / 2147483648 - 1;
    }
  }
  function envelope(t, volume, length, attack = 0.02) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(volume, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + length);
    g.connect(tint);
    return g;
  }
  function start(source, g, t, length, effect) {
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
    start(source, envelope(t, volume, length), t, length);
  }
  function kick(t, accent) {
    const source = ctx.createOscillator();
    source.frequency.setValueAtTime(113, t);
    source.frequency.exponentialRampToValueAtTime(48, t + 0.105);
    start(source, envelope(t, accent, 0.22, 0.008), t, 0.22);
  }
  function brush(t, snare, volume) {
    const source = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    const length = snare ? 0.15 : 0.048;
    source.buffer = noise;
    filter.type = 'bandpass';
    filter.frequency.value = snare ? 1420 : 2900;
    filter.Q.value = snare ? 0.85 : 1.35;
    start(source, envelope(t, volume, length, 0.006), t, length, filter);
  }
  function sequence(index, when) {
    const phase = index % 16;
    const [root, chord, melody] = BARS[Math.floor(index / 16) % BARS.length];
    const t = when + (phase % 2 ? STEP * 0.2 : 0);
    if (phase === 0 || phase === 10) {
      chord.forEach((midi, i) => note(midi, t + i * 0.013, phase ? 0.045 : 0.067, phase ? 0.88 : 1.62, true));
    }
    if (phase === 0 || phase === 8) note(root - (phase === 0 ? 12 : 5), t + 0.012, phase ? 0.1 : 0.13, 0.66);
    if (phase === 0 || phase === 7 || phase === 10) kick(t, phase ? 0.105 : 0.15);
    if (phase === 4 || phase === 12) brush(t + 0.017, true, 0.17);
    if (phase % 2 === 0 || phase === 15) brush(t + 0.025, false, phase % 4 === 2 ? 0.086 : 0.045);
    for (const [beat, pitch] of melody) if (phase === beat) note(pitch, t, 0.083, 0.73, true);
  }
  function schedule() {
    if (!playing || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    if (next < now - 0.18) next = now + 0.045;
    while (next < now + 0.15) {
      sequence(step++, next);
      next += STEP;
    }
  }
  function stop() {
    token++;
    starting = false;
    if (playing) {
      playing = false;
      window.clearInterval(timer);
      const at = ctx.currentTime;
      master.gain.cancelScheduledValues(at);
      master.gain.setTargetAtTime(0, at, 0.018);
      for (const {source} of live) source.stop(at + 0.075);
    }
    status();
  }
  if (!Audio) {
    status('Lo-fi ใช้ไม่ได้', 'เบราว์เซอร์นี้ไม่รองรับเสียง');
    return;
  }
  status();
  button.addEventListener('click', async () => {
    if (playing) return stop();
    if (starting) return;
    const attempt = ++token;
    starting = true;
    status();
    try {
      if (!ctx) initialize();
      await ctx.resume();
      if (token !== attempt) return;
      starting = false;
      playing = true;
      step = 0;
      next = ctx.currentTime + 0.06;
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setTargetAtTime(0.24, ctx.currentTime, 0.08);
      timer = window.setInterval(schedule, 38);
      schedule();
      status();
    } catch {
      if (token !== attempt) return;
      stop();
      status('ลองเปิด Lo-fi ใหม่', 'เริ่มเสียงไม่สำเร็จ ลองกดใหม่');
    }
  });
  window.addEventListener('pagehide', stop);
  return {stop};
}
