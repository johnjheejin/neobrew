let audioCtx = null;
export function ensureAudio() {
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
  } catch {
    audioCtx = null;
  }
}
function beep({ freq = 880, duration = 0.18, type = "sine", gain = 0.25, when = 0 } = {}) {
  ensureAudio();
  if (!audioCtx) return;
  const t0 = audioCtx.currentTime + when,
    o = audioCtx.createOscillator(),
    g = audioCtx.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(1e-4, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.02);
  g.gain.exponentialRampToValueAtTime(1e-4, t0 + duration);
  o.connect(g).connect(audioCtx.destination);
  o.start(t0);
  o.stop(t0 + duration + 0.05);
}
export function pourSound() {
  beep({ freq: 700, duration: 0.14, gain: 0.28 });
  beep({ freq: 1050, duration: 0.14, when: 0.14, gain: 0.28 });
  beep({ freq: 1500, duration: 0.24, when: 0.28, gain: 0.3 });
}
export function countdownSound() {
  beep({ freq: 520, duration: 0.08, gain: 0.18 });
}
export function finishSound() {
  beep({ freq: 660, duration: 0.15, gain: 0.28 });
  beep({ freq: 880, duration: 0.15, when: 0.18, gain: 0.28 });
  beep({ freq: 1320, duration: 0.4, when: 0.36, gain: 0.3 });
}
