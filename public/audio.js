let context;
let muted = false;
const frequencies = [261.63, 293.66, 329.63, 349.23, 392, 440, 493.88, 523.25];

export function unlockAudio() {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return;
  context ??= new Audio();
  if (context.state === 'suspended') context.resume().catch(() => {});
}
export function setMuted(value) { muted = value; }

export function playSound(id, note, volume = 1) {
  if (!context || context.state !== 'running' || muted || volume <= 0) return;
  const start = context.currentTime;
  const gain = context.createGain();
  gain.connect(context.destination);
  const end = start + (id === 'piano' ? .65 : .24);
  const peak = volume * (id === 'piano' ? .18 : .25);
  gain.gain.setValueAtTime(.001, start);
  gain.gain.exponentialRampToValueAtTime(peak + .001, start + .012);
  gain.gain.exponentialRampToValueAtTime(.001, end);
  let source;
  if (id === 'drums' && (note === 1 || note === 2)) {
    const size = Math.floor(context.sampleRate * .24);
    const buffer = context.createBuffer(1, size, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < size; i++) data[i] = Math.random() * 2 - 1;
    source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = note === 1 ? 'bandpass' : 'highpass';
    filter.frequency.value = note === 1 ? 1450 : 6500;
    source.connect(filter).connect(gain);
  } else {
    source = context.createOscillator();
    source.type = id === 'piano' ? 'triangle' : 'sine';
    source.frequency.setValueAtTime(id === 'piano' ? frequencies[note] : note === 0 ? 140 : 220, start);
    if (id === 'drums') source.frequency.exponentialRampToValueAtTime(note === 0 ? 41 : 70, end);
    source.connect(gain);
  }
  source.start(start);
  source.stop(end);
}
