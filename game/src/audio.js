// Tiny WebAudio synth: no audio files, every sound is an oscillator envelope.
let context = null;
function ensure() {
  if (!context) {
    try { context = new (window.AudioContext || window.webkitAudioContext)(); } catch { context = null; }
  }
  if (context && context.state === 'suspended') context.resume();
  return context;
}
function tone(freq, seconds, type, gain, slideTo) {
  const ctx = ensure();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  const now = ctx.currentTime;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + seconds);
  amp.gain.setValueAtTime(gain, now);
  amp.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
  osc.connect(amp).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + seconds);
}
export const sound = {
  unlock() { ensure(); },
  key() { tone(880, 0.18, 'sine', 0.16, 1320); setTimeout(() => tone(1320, 0.22, 'sine', 0.12), 90); },
  chalk() { tone(2200, 0.06, 'triangle', 0.05, 1600); },
  hint() { tone(520, 0.35, 'sine', 0.10, 780); },
  wisp() { tone(340, 0.4, 'sawtooth', 0.08, 110); },
  locked() { tone(180, 0.2, 'square', 0.06, 140); },
  win() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.32, 'triangle', 0.14), i * 120)); },
};
