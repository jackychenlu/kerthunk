import { dim, freeze, rattle, thump } from './motion.js';
import { colorsOf, emit, spawn } from './particles.js';
import { clampPower, isPreset, presets, resolve, weights } from './recipes.js';
import { hush, sing } from './sound.js';
import type { Config, Hit, HitOptions, PresetName } from './types.js';

export { presets, weights };
export type * from './types.js';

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

/** Fire the feedback on an element right now, for example when a request succeeds. */
export function hit(el: Element, preset: PresetName = 'tap', options: HitOptions = {}): Hit {
  const power = clampPower(options.power ?? 1) * clampPower(config.power);
  const recipe = resolve(preset, { weight: options.weight, power });
  if (!browser() || !el || power <= 0) return DONE;

  const reduced = isReduced();
  const now = performance.now();
  if (now - (lastHit.get(el) ?? -Infinity) < (reduced ? MIN_GAP_REDUCED : MIN_GAP)) return DONE;
  lastHit.set(el, now);

  if ((options.sound ?? config.sound) && !muted) attempt(() => sing(recipe, config.volume));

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
  if (claimed.has(event) || el.matches(':disabled') || el.closest('[aria-disabled="true"]')) return;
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

let autoOff: (() => void) | null = null;

/** Wire up every `data-kerthunk="send"` in the page, now and later. */
export function auto(): () => void {
  if (!browser()) return () => {};
  autoOff ??= delegate('[data-kerthunk]', (event, el) => {
    const { kerthunk: name, kerthunkWeight: weight, kerthunkPower: power } = (el as HTMLElement).dataset;
    respond(event, el, isPreset(name) ? name : 'tap', {
      ...(weight && weight in weights ? { weight: weight as HitOptions['weight'] } : {}),
      ...(power ? { power: Number(power) } : {}),
    });
  });
  return () => {
    autoOff?.();
    autoOff = null;
  };
}

export default kerthunk;
