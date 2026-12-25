/*
 * Every sound in the room is made here, in code. Nothing exists until the
 * visitor turns sound on, and nothing plays while it is off.
 */
let ctx: AudioContext | null = null;
let out: GainNode | null = null;
let amp: AudioNode | null = null;
let on = false;

function build() {
  ctx = new AudioContext();
  out = ctx.createGain();
  out.gain.value = 0.5;
  const limit = ctx.createDynamicsCompressor();
  out.connect(limit).connect(ctx.destination);

  // A small driven amp: gain, soft clipping, then the speaker's own dullness.
  const drive = ctx.createGain();
  drive.gain.value = 5;
  const clip = ctx.createWaveShaper();
  clip.curve = Float32Array.from({ length: 1024 }, (_, i) =>
    Math.tanh(((i / 1023) * 2 - 1) * 2.4)
  );
  clip.oversample = '2x';
  const low = ctx.createBiquadFilter();
  low.type = 'highpass';
  low.frequency.value = 95;
  const cab = ctx.createBiquadFilter();
  cab.type = 'lowpass';
  cab.frequency.value = 3600;
  const level = ctx.createGain();
  level.gain.value = 0.2;
  drive.connect(clip).connect(low).connect(cab).connect(level).connect(out);
  amp = drive;
}

export function setSound(value: boolean) {
  on = value;
  if (value && !ctx) build();
  if (value) void ctx?.resume();
  else void ctx?.suspend();
}

/** A plucked string: a burst of noise going round a loop one period long. */
export function pluck(freq: number, strength = 1) {
  if (!on || !ctx || !amp) return;
  const rate = ctx.sampleRate;
  const seconds = 1.4;
  const buffer = ctx.createBuffer(1, rate * seconds, rate);
  const data = buffer.getChannelData(0);
  const period = Math.max(2, Math.round(rate / freq));
  for (let i = 0; i < period; i++) data[i] = Math.random() * 2 - 1;
  for (let i = period; i < data.length; i++) {
    data[i] = (data[i - period] + data[Math.max(0, i - period - 1)]) * 0.4985;
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const gain = ctx.createGain();
  gain.gain.value = 0.35 * strength;
  source.connect(gain).connect(amp);
  source.start();
}

/** Something round landing on something flat. */
export function knock(freq: number, length = 0.09, strength = 1) {
  if (!on || !ctx || !out) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.frequency.setValueAtTime(freq * 1.6, t);
  osc.frequency.exponentialRampToValueAtTime(freq, t + length * 0.4);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.5 * Math.min(1, strength), t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + length);
  osc.connect(gain).connect(out);
  osc.start(t);
  osc.stop(t + length);
}

/** Air: the net, the iron, the television between channels. */
export function hiss(freq: number, length = 0.25, strength = 1) {
  if (!on || !ctx || !out) return;
  const rate = ctx.sampleRate;
  const buffer = ctx.createBuffer(1, Math.ceil(rate * length), rate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 2;
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const band = ctx.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.value = freq;
  band.Q.value = 0.8;
  const gain = ctx.createGain();
  gain.gain.value = 0.35 * strength;
  source.connect(band).connect(gain).connect(out);
  source.start();
}
