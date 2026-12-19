// Tiny WebAudio synth — engine hum, radio chirp, ring chime. No assets.
let ctx = null, engine = null;
function ensure() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; } }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}
export function blip(freq = 880, dur = 0.12, type = 'sine', gain = 0.08) {
  const ac = ensure(); if (!ac) return;
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(gain, ac.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
  o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + dur);
}
export const radioChirp = () => { blip(1240, 0.07, 'square', 0.03); setTimeout(() => blip(980, 0.07, 'square', 0.03), 90); };
export const ringChime = () => { blip(784, 0.16); setTimeout(() => blip(1175, 0.22), 110); };
export const thud = () => blip(90, 0.3, 'triangle', 0.16);
export function engineHum(on, throttle = 0.5) {
  const ac = ensure(); if (!ac) return;
  if (on && !engine) {
    const o = ac.createOscillator(), g = ac.createGain(), f = ac.createBiquadFilter();
    o.type = 'sawtooth'; f.type = 'lowpass'; f.frequency.value = 420;
    g.gain.value = 0.0; o.connect(f).connect(g).connect(ac.destination); o.start();
    engine = { o, g };
  }
  if (engine) {
    engine.o.frequency.setTargetAtTime(52 + throttle * 68, ac.currentTime, 0.1);
    engine.g.gain.setTargetAtTime(on ? 0.035 + throttle * 0.03 : 0, ac.currentTime, 0.15);
  }
}
