export type Weight = 'light' | 'medium' | 'heavy';

export type BuiltInPreset =
  | 'tap' | 'toggle' | 'collect' | 'send'
  | 'success' | 'error' | 'delete' | 'levelup';

/** A built-in preset, or one you added with `definePreset`. */
export type PresetName = BuiltInPreset | (string & {});

/** How hard each weight hits. Presets add character on top of these numbers. */
export interface WeightSpec {
  /** Hit-stop: how long the squashed pose is held, in ms. */
  stop: number;
  /** How long the button takes to settle after the hold, in ms. */
  settle: number;
  /** Fraction of the height lost at the moment of impact. */
  squash: number;
  /** Shake distance in px, before the preset's own axis multiplier. */
  shake: number;
  /** How far the button is pushed down, in px. */
  press: number;
  /** Particles in one burst. */
  particles: number;
  /** Vibration length in ms. */
  buzz: number;
  /** Loudness, 0 to 1, before the master volume. */
  gain: number;
  /** Pitch multiplier: heavier hits sound lower. */
  pitch: number;
}

export interface Burst {
  shape: 'chip' | 'spark' | 'plus';
  /** Main direction in degrees (0 = right, 90 = down). `null` = outward. */
  angle: number | null;
  /** Width of the cone around `angle`, in degrees. */
  spread: number;
  /** Launch speed in px per second. */
  speed: number;
  /** Downward pull in px per second squared. Negative floats up. */
  gravity: number;
}

export type Note =
  | { kind: 'tone'; wave: OscillatorType; from: number; to: number; at: number; len: number; gain: number }
  | { kind: 'noise'; from: number; to: number; at: number; len: number; gain: number };

export interface Preset {
  weight: Weight;
  /** Multiplies the weight's squash. */
  squash: number;
  /** Multiplies the weight's shake, as [x, y]. */
  shake: readonly [number, number];
  /** Hop height, as a multiple of the weight's press depth. */
  lift: number;
  /** Sideways lunge, as a multiple of the weight's press depth. */
  lunge: number;
  burst: Burst | null;
  sound: readonly Note[];
  /** Vibration rhythm: on, off, on… as multiples of the weight's `buzz`. */
  buzz: readonly number[];
}

/** Your own preset: a built-in one, with the parts you want to change. */
export interface PresetChanges extends Partial<Preset> {
  /** The preset to start from. `tap` by default. */
  from?: PresetName;
}

export interface HitOptions {
  /** Override the preset's own weight. */
  weight?: Weight;
  /** Overall strength, 0 to 2. 1 is the tuned default, 0 does nothing. */
  power?: number;
  /** Play the synthesised sound. Off unless you turn it on. */
  sound?: boolean;
  /** Vibrate where the browser supports it. */
  haptics?: boolean;
  particles?: boolean;
  /** Particle colours. By default they come from the element itself. */
  colors?: readonly string[];
  /**
   * Quick repeats climb: each hit within a second of the last sounds higher and
   * lands a little harder, up to eight steps. For counters and collecting.
   */
  combo?: boolean;
  /**
   * A surrounding element that shakes too, and whose running CSS/WAAPI
   * animations freeze during the hit-stop. Off by default.
   */
  stage?: Element | string | null;
}

export interface Config {
  power: number;
  sound: boolean;
  haptics: boolean;
  particles: boolean;
  /** Master volume, 0 to 1. */
  volume: number;
  /**
   * `auto` follows the system setting. `always` forces the reduced version,
   * for an in-app switch. There is deliberately no way to ignore the system.
   */
  reducedMotion: 'auto' | 'always';
}

export interface Hit {
  /** Resolves when the element has settled. Never rejects. */
  finished: Promise<void>;
  /** Stop moving now. */
  cancel(): void;
}
