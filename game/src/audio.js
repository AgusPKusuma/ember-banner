// Procedural WebAudio: sword clangs, bow twangs, ember bursts, heal chimes and a
// low war-drum under the phases. No audio files; everything is oscillators and
// filtered noise, created lazily on the first user gesture.

let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensure() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (muted || !ensure()) return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t); osc.stop(t + dur + 0.02);
}

function noise(dur, filterFreq, gain = 0.1, delay = 0) {
  if (muted || !ensure()) return;
  const t = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buffer;
  const filter = ctx.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = filterFreq;
  const g = ctx.createGain(); g.gain.value = gain;
  src.connect(filter).connect(g).connect(ctx.destination);
  src.start(t);
}

export const sfx = {
  select: () => tone(660, 0.07, 'triangle', 0.06),
  move: () => { noise(0.12, 500, 0.04); tone(220, 0.1, 'sine', 0.04, 180); },
  sword: () => { noise(0.14, 2600, 0.14); tone(1180, 0.16, 'square', 0.05, 420); },
  bow: () => { tone(340, 0.12, 'sawtooth', 0.05, 90); noise(0.1, 1800, 0.06, 0.03); },
  ember: () => { noise(0.35, 700, 0.16); tone(160, 0.35, 'sawtooth', 0.07, 60); },
  heal: () => { tone(523, 0.22, 'sine', 0.09); tone(784, 0.3, 'sine', 0.09, null, 0.1); },
  miss: () => noise(0.16, 1200, 0.07),
  death: () => { tone(196, 0.4, 'triangle', 0.12, 65); noise(0.3, 300, 0.1); },
  drum: () => { tone(82, 0.28, 'sine', 0.2, 55); tone(82, 0.28, 'sine', 0.16, 55, 0.22); },
  horn: () => { tone(392, 0.3, 'sawtooth', 0.06); tone(523, 0.42, 'sawtooth', 0.06, null, 0.16); },
  denied: () => tone(140, 0.12, 'square', 0.05),
  victory: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.34, 'triangle', 0.11, null, i * 0.14)),
  defeat: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, 'triangle', 0.11, null, i * 0.18)),
};

export function strikeSfx(cls) {
  if (cls === 'archer' || cls === 'skirmisher') sfx.bow();
  else if (cls === 'mage' || cls === 'hexer') sfx.ember();
  else sfx.sword();
}
