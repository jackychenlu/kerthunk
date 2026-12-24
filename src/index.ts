import { isHeld, listenForHold } from './hold.js';
import type { HoldOptions } from './hold.js';
import { charge, dim, freeze, rattle, thump } from './motion.js';
import { colorsOf, emit, spawn } from './particles.js';
import { clampPower, definePreset, isPreset, presets, resolve, weights } from './recipes.js';
import { hush, rise, sing } from './sound.js';
import type { Config, Hit, HitOptions, PresetName } from './types.js';

export { definePreset, presets, weights };
export type * from './types.js';
export type { HoldOptions } from './hold.js';

export type Target = string | Element | Iterable<Element>;

const config: Config = {
  power: 1,
  sound: false,
  haptics: true,
  particles: true,
  volume: 0.4,
  reducedMotion: 'auto',
};
let muted = false;

const browser = () => typeof window !== 'undefined' && typeof document !== 'undefined';

export function configure(changes: Partial<Config>): Readonly<Config> {
  for (const [key, value] of Object.entries(changes)) {
    if (value !== undefined && key in config) Object.assign(config, { [key]: value });
  }
  return { ...config };
}

/** Silence every sound, including buttons that ask for it. `mute(false)` brings them back. */
export function mute(on = true) {
  muted = on;
  if (on) hush();
}
export const isMuted = () => muted;

/** True when movement is off, by the system setting or by `configure`. */
export function isReduced(): boolean {
  return config.reducedMotion === 'always'
    || (browser() && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
}

function buzz(pattern: number[]) {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  // Before the first tap browsers refuse to vibrate, and log a warning about it.
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
  navigator.vibrate(pattern);
}

/** Feedback is decoration: a browser that refuses a part must not break the click. */
function attempt<T>(effect: () => T): T | null {
  try {
    return effect();
  } catch {
    return null;
  }
}

const DONE: Hit = { finished: Promise.resolve(), cancel() {} };
const lastHit = new WeakMap<Element, number>();
/** Holding Enter repeats the click up to about 30 times a second. */
const MIN_GAP = 70;
/** The reduced version changes brightness, so it is held under three times a second. */
const MIN_GAP_REDUCED = 350;

const streaks = new WeakMap<Element, { count: number; at: number }>();
const STREAK_GAP = 1000;
/** A major pentatonic scale: any two of its notes sound fine together. */
const CLIMB = [0, 2, 4, 7, 9, 12, 14, 16, 19];

function climb(el: Element, now: number): number {
  const last = streaks.get(el);
  const count = last && now - last.at < STREAK_GAP ? Math.min(CLIMB.length - 1, last.count + 1) : 0;
  streaks.set(el, { count, at: now });
  return count;
}

/** Fire the feedback on an element right now, for example when a request succeeds. */
export function hit(el: Element, preset: PresetName = 'tap', options: HitOptions = {}): Hit {
  const power = clampPower(options.power ?? 1) * clampPower(config.power);
  let recipe = resolve(preset, { weight: options.weight, power });
  if (!browser() || !el || power <= 0) return DONE;

  const reduced = isReduced();
  const now = performance.now();
  if (now - (lastHit.get(el) ?? -Infinity) < (reduced ? MIN_GAP_REDUCED : MIN_GAP)) return DONE;
  lastHit.set(el, now);
  let lift = 1;
  if (options.combo) {
    const step = climb(el, now);
    lift = 2 ** (CLIMB[step]! / 12);
    recipe = resolve(preset, { weight: options.weight, power: power * (1 + step * 0.06) });
  }

  if ((options.sound ?? config.sound) && !muted) attempt(() => sing(recipe, config.volume, lift));

  const animations: (Animation | null)[] = [];
  if (reduced) {
    animations.push(attempt(() => dim(el)));
  } else {
    if (options.haptics ?? config.haptics) attempt(() => buzz(recipe.buzz));
    if (options.particles ?? config.particles) {
      // Measured before the element moves, and before a click handler can remove it.
      attempt(() => emit(spawn(recipe, el.getBoundingClientRect(), options.colors ?? colorsOf(el))));
    }
    animations.push(attempt(() => thump(el, recipe)));
    const stage = typeof options.stage === 'string' ? document.querySelector(options.stage) : options.stage;
    if (stage && stage !== el) {
      animations.push(attempt(() => rattle(stage, recipe)));
      attempt(() => freeze(stage, recipe.stop, new Set(animations)));
    }
  }

  const settled = animations.map((a) => a?.finished?.then(() => {}, () => {}));
  return {
    finished: Promise.all(settled).then(() => {}),
    cancel: () => animations.forEach((a) => a?.cancel()),
  };
}

/** One click gives one hit, even when several registrations match the same button. */
const claimed = new WeakSet<Event>();

function respond(event: Event, el: Element, preset: PresetName, options?: HitOptions) {
  if (claimed.has(event) || isHeld(el) || el.matches(':disabled') || el.closest('[aria-disabled="true"]')) return;
  claimed.add(event);
  hit(el, preset, options);
}

function delegate(selector: string, act: (event: Event, el: Element) => void): () => void {
  const listener = (event: Event) => {
    const from = event.target instanceof Element ? event.target.closest(selector) : null;
    if (from) act(event, from);
  };
  // Capture: runs before the page's own handlers, which may remove the button.
  document.addEventListener('click', listener, true);
  return () => document.removeEventListener('click', listener, true);
}

/**
 * Give buttons feedback. A selector also covers buttons added later.
 * Listens for `click`, so mouse, touch, Enter, Space and assistive tech all count.
 * Returns a function that undoes it.
 */
export function kerthunk(target: Target, preset: PresetName = 'tap', options?: HitOptions): () => void {
  resolve(preset, { weight: options?.weight }); // A typo should fail here, not on the first click.
  if (!browser()) return () => {};
  if (typeof target === 'string') {
    document.querySelector(target); // Throws now if the selector is invalid.
    return delegate(target, (event, el) => respond(event, el, preset, options));
  }
  const elements = target instanceof Element ? [target] : [...target];
  const listener = (event: Event) => respond(event, event.currentTarget as Element, preset, options);
  for (const el of elements) el.addEventListener('click', listener, true);
  return () => elements.forEach((el) => el.removeEventListener('click', listener, true));
}

const HOLD_MS = 700;
/** Shorter than this is a tap, longer than this and people give up. */
const holdTime = (ms: unknown) => {
  const value = Number(ms);
  return Number.isFinite(value) && value > 0 ? Math.min(5000, Math.max(200, value)) : HOLD_MS;
};

function holding(find: (from: EventTarget | null) => Element | null, settings: (el: Element) => { preset: PresetName; options: HoldOptions }) {
  return listenForHold(
    find,
    (el) => {
      const { ms, onHold, onTap } = settings(el).options;
      return { ms: holdTime(ms), onHold, onTap };
    },
    {
      begin(el, ms) {
        const { preset, options } = settings(el);
        const power = clampPower(options.power ?? 1) * clampPower(config.power);
        const recipe = resolve(preset, { weight: options.weight, power });
        // Power 0 turns the show off. The fill stays: it says how long is left.
        const fill = attempt(() => charge(el, recipe, ms, isReduced() || power <= 0));
        const hushRise = (options.sound ?? config.sound) && !muted && power > 0
          ? attempt(() => rise(ms, config.volume * Math.min(1, power), recipe.pitch))
          : null;
        return () => {
          fill?.cancel();
          attempt(() => hushRise?.());
        };
      },
      land(el) {
        const { preset, options } = settings(el);
        hit(el, preset, options);
      },
    },
  );
}

/**
 * Make a button that has to be held, for steps that are hard to undo. It fills
 * up while held and lands with the preset's full weight. Works with a mouse, a
 * finger, Enter and Space. Letting go early does nothing but call `onTap`.
 *
 * Plain clicks on these buttons are swallowed, so do the work in `onHold`, or
 * listen for the `kerthunk:hold` event.
 */
export function hold(target: Target, preset: PresetName = 'delete', options: HoldOptions = {}): () => void {
  resolve(preset, { weight: options.weight });
  if (!browser()) return () => {};
  const settings = () => ({ preset, options });
  if (typeof target === 'string') {
    document.querySelector(target);
    return holding((from) => (from instanceof Element ? from.closest(target) : null), settings);
  }
  const elements = target instanceof Element ? [target] : [...target];
  return holding((from) => elements.find((el) => from instanceof Element && el.contains(from)) ?? null, settings);
}

/** What `data-kerthunk-*` says about one element. */
function fromData(el: Element): { preset: PresetName; options: HoldOptions } {
  const { kerthunk: name, kerthunkWeight: weight, kerthunkPower: power, kerthunkHold: ms, kerthunkCombo: combo } = (el as HTMLElement).dataset;
  return {
    preset: isPreset(name) ? name : ms === undefined ? 'tap' : 'delete',
    options: {
      ...(weight && weight in weights ? { weight: weight as HitOptions['weight'] } : {}),
      ...(power ? { power: Number(power) } : {}),
      ...(ms === undefined ? {} : { ms: Number(ms) }),
      ...(combo === undefined || combo === 'false' ? {} : { combo: true }),
    },
  };
}

let autoOff: (() => void) | null = null;

/** Wire up every `data-kerthunk="send"` and `data-kerthunk-hold` in the page, now and later. */
export function auto(): () => void {
  if (!browser()) return () => {};
  if (!autoOff) {
    const clicks = delegate('[data-kerthunk]', (event, el) => {
      const { preset, options } = fromData(el);
      respond(event, el, preset, options);
    });
    const holds = holding((from) => (from instanceof Element ? from.closest('[data-kerthunk-hold]') : null), fromData);
    autoOff = () => {
      clicks();
      holds();
    };
  }
  return () => {
    autoOff?.();
    autoOff = null;
  };
}

export default kerthunk;
