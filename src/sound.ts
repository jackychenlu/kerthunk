import type { Recipe } from './recipes.js';

const MAX_VOICES = 24;
let context: AudioContext | null = null;
let master: GainNode | null = null;
let noise: AudioBuffer | null = null;
let voices = 0;

function start(): AudioContext | null {
  if (context) return context;
  const Ctor = globalThis.AudioContext ?? (globalThis as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  const ctx = new Ctor();
  master = ctx.createGain();
  // Several buttons at once must not add up to something loud.
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -12;
  limiter.ratio.value = 12;
  limiter.attack.value = 0.002;
  limiter.release.value = 0.1;
  master.connect(limiter).connect(ctx.destination);
  noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate / 2), ctx.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return (context = ctx);
}

/**
 * Everything is synthesised here; the package ships no audio files.
 * Call it from a user gesture, or the browser keeps the context suspended.
 */
export function sing(r: Recipe, volume: number) {
  const ctx = start();
  if (!ctx || !master || r.gain <= 0 || volume <= 0) return;
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
  master.gain.value = Math.min(1, volume);
  // Repeating the exact same sound is tiring, so each hit drifts by up to 3%.
  const pitch = r.pitch * (0.97 + Math.random() * 0.06);
  const now = ctx.currentTime + 0.005;

  for (const note of r.preset.sound) {
    if (voices >= MAX_VOICES) return;
    const at = now + note.at;
    const end = at + note.len;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, at);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0002, note.gain * r.gain), at + 0.004);
    env.gain.exponentialRampToValueAtTime(0.0001, end);
    env.connect(master);

    let source: AudioScheduledSourceNode;
    if (note.kind === 'tone') {
      const osc = ctx.createOscillator();
      osc.type = note.wave;
      osc.frequency.setValueAtTime(note.from * pitch, at);
      osc.frequency.exponentialRampToValueAtTime(note.to * pitch, end);
      osc.connect(env);
      source = osc;
    } else {
      const hiss = ctx.createBufferSource();
      hiss.buffer = noise;
      hiss.loop = true;
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.setValueAtTime(note.from * pitch, at);
      band.frequency.exponentialRampToValueAtTime(note.to * pitch, end);
      hiss.connect(band).connect(env);
      source = hiss;
    }
    voices++;
    source.onended = () => {
      voices--;
      env.disconnect();
    };
    source.start(at);
    source.stop(end + 0.02);
  }
}

/** Cut whatever is still ringing. */
export function hush() {
  if (master) master.gain.value = 0;
}
