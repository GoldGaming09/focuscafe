// Procedural café ambience. Everything is synthesised with WebAudio so the
// prototype stays asset-free. Started only after a user gesture.

let ctx = null;
let master = null;
let noiseGain = null;
let started = false;
let muted = false;
let clinkTimer = null;

function createNoiseBuffer(seconds = 6) {
  const rate = ctx.sampleRate;
  const length = Math.floor(rate * seconds);
  const buffer = ctx.createBuffer(1, length, rate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    last = (last + 0.02 * white) / 1.02;
    data[i] = last * 3.2;
  }
  return buffer;
}

export function initAudio() {
  if (ctx) {
    if (ctx.state === "suspended") ctx.resume();
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();

  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.34;
  master.connect(ctx.destination);

  // room tone: brown noise, gently filtered + breathing
  const src = ctx.createBufferSource();
  src.buffer = createNoiseBuffer(6);
  src.loop = true;

  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 760;
  lp.Q.value = 0.6;

  const hp = ctx.createBiquadFilter();
  hp.type = "highpass";
  hp.frequency.value = 70;

  noiseGain = ctx.createGain();
  noiseGain.gain.value = 0.16;

  const breath = ctx.createOscillator();
  breath.frequency.value = 0.07;
  const breathGain = ctx.createGain();
  breathGain.gain.value = 0.045;
  breath.connect(breathGain);
  breathGain.connect(noiseGain.gain);
  breath.start();

  src.connect(hp);
  hp.connect(lp);
  lp.connect(noiseGain);
  noiseGain.connect(master);
  src.start();

  // a distant, warm hum (fridge / espresso machine)
  const hum = ctx.createOscillator();
  hum.type = "sine";
  hum.frequency.value = 62;
  const humGain = ctx.createGain();
  humGain.gain.value = 0.02;
  hum.connect(humGain);
  humGain.connect(master);
  hum.start();

  started = true;
  scheduleClink();
}

function scheduleClink() {
  clearTimeout(clinkTimer);
  const delay = 9000 + Math.random() * 14000;
  clinkTimer = setTimeout(() => {
    if (ctx && !muted) playClink();
    if (started) scheduleClink();
  }, delay);
}

export function playClink() {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const freq = 2100 + Math.random() * 1400;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(freq, t);
  osc.frequency.exponentialRampToValueAtTime(freq * 0.72, t + 0.22);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(0.05, t + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
  osc.connect(gain);
  gain.connect(master);
  osc.start(t);
  osc.stop(t + 0.32);
}

export function playClick() {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(720, t);
  osc.frequency.exponentialRampToValueAtTime(420, t + 0.07);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(0.07, t + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
  osc.connect(gain);
  gain.connect(master);
  osc.start(t);
  osc.stop(t + 0.14);
}

export function playPageTurn() {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const src = ctx.createBufferSource();
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.22), ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 2);
  }
  src.buffer = buf;
  const bp = ctx.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.value = 1600;
  bp.Q.value = 0.7;
  const gain = ctx.createGain();
  gain.gain.value = 0.16;
  src.connect(bp);
  bp.connect(gain);
  gain.connect(master);
  src.start(t);
}

export function playChime() {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime;
  const notes = [523.25, 659.25, 783.99];
  notes.forEach((freq, i) => {
    const t = t0 + i * 0.13;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.09, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t);
    osc.stop(t + 1.7);
  });
}

export function setMuted(value) {
  muted = value;
  if (master && ctx) {
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setTargetAtTime(muted ? 0 : 0.34, ctx.currentTime, 0.15);
  }
}

export function isMuted() {
  return muted;
}
