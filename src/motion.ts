import type { Recipe } from './recipes.js';

export interface Pose { x: number; y: number; sx: number; sy: number }

const STEPS = 18;
const TAU = Math.PI * 2;

/**
 * Where the element is `t` of the way through settling (0 to 1).
 * t = 0 is exactly the pose held during the hit-stop, t = 1 is exactly at rest.
 */
export function poseAt(r: Recipe, t: number): Pose {
  const decay = Math.exp(-4.2 * t) * (1 - t);
  const spring = decay * Math.cos(TAU * 1.25 * t);
  const rattle = decay * Math.sin(TAU * 3.5 * t);
  const hop = t < 0.6 ? Math.sin((Math.PI * t) / 0.6) : 0;
  return {
    x: r.shakeX * rattle + r.lunge * hop,
    // The second axis runs at another rate, so a shake doesn't draw a straight line.
    y: r.press * spring + r.shakeY * decay * Math.sin(TAU * 4.5 * t) - r.lift * hop,
    sx: 1 + r.squash * 0.5 * spring,
    sy: 1 - r.squash * spring,
  };
}

const n = (v: number) => String(Math.round(v * 1e4) / 1e4);
const css = (p: Pose, scale: boolean) =>
  `translate(${n(p.x)}px, ${n(p.y)}px)` + (scale ? ` scale(${n(p.sx)}, ${n(p.sy)})` : '');

export function keyframes(r: Recipe, scale = true): Keyframe[] {
  const total = r.stop + r.settle;
  const hold = r.stop / total;
  const frames: Keyframe[] = [{ transform: css(poseAt(r, 0), scale), offset: 0 }];
  for (let i = hold > 0 ? 0 : 1; i <= STEPS; i++) {
    const t = i / STEPS;
    frames.push({ transform: css(poseAt(r, t), scale), offset: Math.min(1, hold + (1 - hold) * t) });
  }
  return frames;
}

const running = new WeakMap<Element, Animation>();

function play(el: Element, frames: Keyframe[], duration: number, composite: CompositeOperation): Animation | null {
  if (typeof el.animate !== 'function') return null;
  // A fast second press replaces the first one. Stacked shakes would grow without limit.
  running.get(el)?.cancel();
  const animation = el.animate(frames, { duration, composite });
  running.set(el, animation);
  return animation;
}

/** Adds to whatever transform the element already has, and leaves nothing behind. */
export const thump = (el: Element, r: Recipe) => play(el, keyframes(r), r.stop + r.settle, 'add');

/** The stage only shakes: scaling a whole panel makes its text swim. */
export function rattle(stage: Element, r: Recipe) {
  const px = Math.max(r.shakeX, r.shakeY, r.press * 0.5);
  const quiet: Recipe = { ...r, press: 0, lift: 0, lunge: 0, shakeX: px * 0.6, shakeY: px * 0.6 };
  return play(stage, keyframes(quiet, false), r.stop + r.settle, 'add');
}

/** The reduced-motion stand-in: one soft fade, no movement. */
export const dim = (el: Element) => play(el, [{ opacity: 0.65 }, { opacity: 1 }], 180, 'replace');

/**
 * The wait while a button is held: it fills from the left and shivers more and
 * more. With reduced motion only the fill is left, because that is information.
 */
export function charge(el: Element, r: Recipe, ms: number, still: boolean): Animation | null {
  const width = el.getBoundingClientRect().width;
  const steps = still ? 1 : Math.max(8, Math.round(ms / 30));
  const reach = Math.min(3, 0.6 + r.press * 0.5);
  const frames: Keyframe[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const shake = reach * t * t;
    frames.push({
      // Drawn under the label and above the background, with nothing added to the page.
      boxShadow: `inset ${n(width * t)}px 0 0 0 color-mix(in srgb, currentColor 28%, transparent)`,
      ...(still ? {} : { transform: `translate(${n(i % 2 ? shake : -shake)}px, ${n(r.press * 0.5 * t)}px)` }),
    });
  }
  return play(el, frames, ms, 'add');
}

const frozen = new Map<Animation, number>();
let thaw: ReturnType<typeof setTimeout> | undefined;

/** Hit-stop for the stage: hold every running animation inside it for `ms`. */
export function freeze(stage: Element, ms: number, skip: ReadonlySet<Animation | null>) {
  if (ms <= 0 || typeof stage.getAnimations !== 'function') return;
  for (const animation of stage.getAnimations({ subtree: true })) {
    if (skip.has(animation) || frozen.has(animation) || animation.playState !== 'running') continue;
    // playbackRate, not pause(): pausing from script would make the element
    // ignore later changes to its own `animation-play-state`.
    frozen.set(animation, animation.playbackRate);
    animation.playbackRate = 0;
  }
  clearTimeout(thaw);
  thaw = setTimeout(() => {
    for (const [animation, rate] of frozen) animation.playbackRate = rate;
    frozen.clear();
  }, ms);
}
