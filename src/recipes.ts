import type { BuiltInPreset, HitOptions, Preset, PresetChanges, PresetName, Weight, WeightSpec } from './types.js';

export const weights: Readonly<Record<Weight, WeightSpec>> = {
  light:  { stop: 16, settle: 170, squash: 0.03, shake: 1,   press: 1, particles: 4,  buzz: 8,  gain: 0.5,  pitch: 1.15 },
  medium: { stop: 42, settle: 280, squash: 0.07, shake: 2.5, press: 2, particles: 9,  buzz: 14, gain: 0.75, pitch: 1 },
  heavy:  { stop: 80, settle: 430, squash: 0.12, shake: 5,   press: 4, particles: 18, buzz: 26, gain: 1,    pitch: 0.8 },
};

const builtIn: Record<BuiltInPreset, Preset> = {
  tap: {
    weight: 'light', squash: 1, shake: [0, 0], lift: 0, lunge: 0, burst: null, buzz: [1],
    sound: [
      { kind: 'noise', from: 2600, to: 1800, at: 0, len: 0.02, gain: 0.5 },
      { kind: 'tone', wave: 'sine', from: 320, to: 170, at: 0, len: 0.06, gain: 0.8 },
    ],
  },
  toggle: {
    weight: 'light', squash: 0.8, shake: [0, 0], lift: 0, lunge: 1.5, burst: null, buzz: [1, 4, 1],
    sound: [
      { kind: 'tone', wave: 'triangle', from: 420, to: 400, at: 0, len: 0.04, gain: 0.7 },
      { kind: 'tone', wave: 'triangle', from: 640, to: 620, at: 0.055, len: 0.06, gain: 0.7 },
    ],
  },
  collect: {
    weight: 'light', squash: 1.4, shake: [0, 0], lift: 4, lunge: 0, buzz: [1, 3, 1],
    burst: { shape: 'plus', angle: -90, spread: 70, speed: 170, gravity: 120 },
    sound: [
      { kind: 'tone', wave: 'sine', from: 880, to: 880, at: 0, len: 0.07, gain: 0.7 },
      { kind: 'tone', wave: 'sine', from: 1320, to: 1320, at: 0.06, len: 0.16, gain: 0.7 },
    ],
  },
  send: {
    weight: 'medium', squash: 0.8, shake: [0, 0], lift: 0, lunge: 4, buzz: [1],
    burst: { shape: 'spark', angle: 0, spread: 40, speed: 420, gravity: 0 },
    sound: [
      { kind: 'noise', from: 700, to: 3200, at: 0, len: 0.17, gain: 0.7 },
      { kind: 'tone', wave: 'sine', from: 230, to: 520, at: 0, len: 0.13, gain: 0.6 },
    ],
  },
  success: {
    weight: 'medium', squash: 1, shake: [0, 0], lift: 2.5, lunge: 0, buzz: [1, 4, 1.5],
    burst: { shape: 'spark', angle: null, spread: 30, speed: 260, gravity: 200 },
    sound: [
      { kind: 'tone', wave: 'triangle', from: 523, to: 523, at: 0, len: 0.1, gain: 0.7 },
      { kind: 'tone', wave: 'triangle', from: 784, to: 784, at: 0.09, len: 0.2, gain: 0.7 },
    ],
  },
  error: {
    weight: 'medium', squash: 0.3, shake: [2.4, 0], lift: 0, lunge: 0, burst: null, buzz: [1.5, 3, 1.5],
    sound: [
      { kind: 'tone', wave: 'triangle', from: 190, to: 160, at: 0, len: 0.09, gain: 1 },
      { kind: 'tone', wave: 'triangle', from: 160, to: 125, at: 0.11, len: 0.13, gain: 1 },
    ],
  },
  delete: {
    weight: 'heavy', squash: 1.2, shake: [0.6, 1], lift: 0, lunge: 0, buzz: [0.4, 1.2, 1.6],
    burst: { shape: 'chip', angle: null, spread: 50, speed: 240, gravity: 1100 },
    sound: [
      { kind: 'noise', from: 1900, to: 900, at: 0, len: 0.025, gain: 0.5 },
      { kind: 'tone', wave: 'sine', from: 165, to: 48, at: 0.04, len: 0.24, gain: 1 },
      { kind: 'noise', from: 420, to: 120, at: 0.04, len: 0.12, gain: 0.8 },
    ],
  },
  levelup: {
    weight: 'heavy', squash: 1, shake: [0, 0.4], lift: 3, lunge: 0, buzz: [0.5, 2, 0.5, 2, 1.6],
    burst: { shape: 'plus', angle: -90, spread: 130, speed: 360, gravity: 420 },
    // Pitched up to cancel the heavy weight's drop, so the arpeggio stays bright.
    sound: [
      { kind: 'tone', wave: 'triangle', from: 654, to: 654, at: 0, len: 0.09, gain: 0.6 },
      { kind: 'tone', wave: 'triangle', from: 824, to: 824, at: 0.07, len: 0.09, gain: 0.6 },
      { kind: 'tone', wave: 'triangle', from: 980, to: 980, at: 0.14, len: 0.09, gain: 0.6 },
      { kind: 'tone', wave: 'triangle', from: 1308, to: 1308, at: 0.21, len: 0.3, gain: 0.7 },
    ],
  },
};

const table: Record<string, Preset> = builtIn;
/** Every preset there is: the built-in ones and your own. */
export const presets: Readonly<Record<string, Preset>> = table;
const fixed = new Set(Object.keys(builtIn));

const SHAPES = ['chip', 'spark', 'plus'];
const WAVES = ['sine', 'square', 'sawtooth', 'triangle'];
const real = (...values: unknown[]) => values.every((v) => typeof v === 'number' && Number.isFinite(v));
const above = (...values: unknown[]) => real(...values) && (values as number[]).every((v) => v > 0);

function problem(p: Preset): string | null {
  if (!isWeight(p.weight)) return 'weight must be light, medium or heavy';
  if (!real(p.squash, p.lift, p.lunge)) return 'squash, lift and lunge must be numbers';
  if (!Array.isArray(p.shake) || p.shake.length !== 2 || !real(...p.shake)) return 'shake must be two numbers, [x, y]';
  if (!Array.isArray(p.buzz) || !p.buzz.every((b) => real(b) && b >= 0)) return 'buzz must be a list of numbers, 0 or more';
  const b = p.burst;
  if (b && (!SHAPES.includes(b.shape) || !real(b.spread, b.speed, b.gravity) || !(b.angle === null || real(b.angle)))) {
    return 'burst needs shape (chip, spark or plus), angle (a number or null), spread, speed and gravity';
  }
  if (!Array.isArray(p.sound)) return 'sound must be a list of notes';
  for (const note of p.sound) {
    if (note?.kind !== 'tone' && note?.kind !== 'noise') return "a note's kind must be tone or noise";
    if (note.kind === 'tone' && !WAVES.includes(note.wave)) return `a tone's wave must be one of ${WAVES.join(', ')}`;
    // Web Audio throws on a pitch of 0, and a hit would then lose its sound without a word.
    if (!above(note.from, note.to, note.len) || !real(note.at, note.gain) || note.at < 0) return 'a note needs from, to and len above 0, plus at and gain';
  }
  return null;
}

/**
 * Add a preset of your own, built on an existing one. Use its name anywhere a
 * preset name goes, `data-kerthunk` included. Mistakes throw here, not on a click.
 */
export function definePreset(name: string, { from = 'tap', ...changes }: PresetChanges = {}): string {
  if (!/^[a-z][\w-]*$/i.test(name) || name in Object.prototype) throw new TypeError(`kerthunk: "${name}" cannot be a preset name. Use letters, digits and hyphens.`);
  if (fixed.has(name)) throw new TypeError(`kerthunk: "${name}" is built in. Pick another name.`);
  if (!isPreset(from)) throw new TypeError(`kerthunk: unknown preset "${String(from)}". Use one of: ${Object.keys(table).join(', ')}.`);
  const given = Object.fromEntries(Object.entries(changes).filter(([, v]) => v !== undefined));
  const unknown = Object.keys(given).find((key) => !(key in table[from]!));
  if (unknown) throw new TypeError(`kerthunk: a preset has no "${unknown}".`);
  const preset = structuredClone({ ...table[from]!, ...given }) as Preset;
  const wrong = problem(preset);
  if (wrong) throw new TypeError(`kerthunk: preset "${name}": ${wrong}.`);
  table[name] = preset;
  return name;
}

/** Weight and preset multiplied out, with `power` applied: what the effects read. */
export interface Recipe {
  weight: Weight;
  stop: number;
  settle: number;
  squash: number;
  press: number;
  shakeX: number;
  shakeY: number;
  lift: number;
  lunge: number;
  particles: number;
  gain: number;
  pitch: number;
  buzz: number[];
  preset: Preset;
}

export const isPreset = (name: unknown): name is PresetName =>
  typeof name === 'string' && Object.prototype.hasOwnProperty.call(presets, name);

export const isWeight = (name: unknown): name is Weight =>
  typeof name === 'string' && Object.prototype.hasOwnProperty.call(weights, name);

export function clampPower(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) ? Math.min(2, Math.max(0, n)) : 1;
}

export function resolve(name: PresetName, options: Pick<HitOptions, 'weight' | 'power'> = {}): Recipe {
  if (!isPreset(name)) {
    throw new TypeError(`kerthunk: unknown preset "${String(name)}". Use one of: ${Object.keys(presets).join(', ')}.`);
  }
  const preset = presets[name]!;
  const weight = options.weight ?? preset.weight;
  if (!isWeight(weight)) {
    throw new TypeError(`kerthunk: unknown weight "${String(weight)}". Use light, medium or heavy.`);
  }
  const w = weights[weight];
  const p = clampPower(options.power ?? 1);
  return {
    weight,
    preset,
    stop: w.stop * p,
    settle: w.settle,
    // A label that loses a third of its height stops being readable.
    squash: Math.min(0.3, w.squash * preset.squash * p),
    press: w.press * p,
    shakeX: w.shake * preset.shake[0] * p,
    shakeY: w.shake * preset.shake[1] * p,
    lift: w.press * preset.lift * p,
    lunge: w.press * preset.lunge * p,
    particles: preset.burst ? Math.round(w.particles * p) : 0,
    gain: Math.min(1, w.gain * p),
    pitch: w.pitch,
    // Even entries vibrate and odd ones pause. Only the vibration grows with power.
    buzz: preset.buzz.map((beat, i) => Math.round(beat * w.buzz * (i % 2 ? 1 : p))),
  };
}
