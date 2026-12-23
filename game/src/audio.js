// DUSTLINE KARTS — tiny WebAudio synth: engine hum, boost whoosh, chimes.
// No audio files; everything is oscillators and filtered noise, started on
// the first user gesture so browsers allow it.

let ctx = null;
let engineOsc = null;
let engineGain = null;
let windGain = null;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
  } catch { return; }
  engineOsc = ctx.createOscillator();
  engineOsc.type = 'sawtooth';
  engineOsc.frequency.value = 62;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 620;
  engineGain = ctx.createGain();
  engineGain.gain.value = 0;
  engineOsc.connect(filter).connect(engineGain).connect(ctx.destination);
  engineOsc.start();

  const len = ctx.sampleRate * 1.2;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const noise = ctx.createBufferSource();
  noise.buffer = buffer;
  noise.loop = true;
  const band = ctx.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.value = 900;
  band.Q.value = 0.6;
  windGain = ctx.createGain();
  windGain.gain.value = 0;
  noise.connect(band).connect(windGain).connect(ctx.destination);
  noise.start();
}

export function engineSound(speedRatio, boosting, racing) {
  if (!ctx || !engineOsc) return;
  const t = ctx.currentTime;
  const rpm = 58 + Math.abs(speedRatio) * 165 + (boosting ? 46 : 0);
  engineOsc.frequency.setTargetAtTime(rpm, t, 0.06);
  engineGain.gain.setTargetAtTime(racing ? 0.028 + Math.abs(speedRatio) * 0.03 : 0, t, 0.12);
  windGain.gain.setTargetAtTime(racing ? Math.abs(speedRatio) * 0.05 + (boosting ? 0.05 : 0) : 0, t, 0.15);
}

function tone(freq, dur, type, vol, slideTo) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  gain.gain.setValueAtTime(vol || 0.08, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

export const sfx = {
  pickup() { tone(880, 0.12, 'sine', 0.07); setTimeout(() => tone(1318, 0.16, 'sine', 0.07), 70); },
  chain(n) { tone(520 + n * 180, 0.14, 'triangle', 0.09); },
  megaboost() { tone(392, 0.5, 'sawtooth', 0.06, 1175); tone(784, 0.5, 'triangle', 0.08, 1568); },
  spin() { tone(720, 0.45, 'square', 0.05, 140); },
  blocked() { tone(1180, 0.18, 'sine', 0.08, 880); },
  count(final) { tone(final ? 1046 : 587, final ? 0.5 : 0.22, 'square', 0.07); },
  lap() { tone(784, 0.16, 'triangle', 0.09); setTimeout(() => tone(1046, 0.24, 'triangle', 0.09), 110); },
  fanfare() {
    [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.42, 'triangle', 0.1), i * 150));
  },
};
