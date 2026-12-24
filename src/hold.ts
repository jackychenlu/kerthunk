import type { HitOptions } from './types.js';

export interface HoldOptions extends HitOptions {
  /** How long the button has to be held, in ms. */
  ms?: number;
  /** Runs once the button was held long enough. Do the real work here. */
  onHold?: (el: Element) => void;
  /**
   * Runs on a plain click: a short press, or a screen reader or switch that
   * cannot hold. Ask for confirmation another way here.
   */
  onTap?: (el: Element) => void;
}

export interface HoldEffects {
  /** Called as the hold starts. Returns what to stop when it ends. */
  begin(el: Element, ms: number): () => void;
  land(el: Element): void;
}

type Find = (from: EventTarget | null) => Element | null;
const finders = new Set<Find>();

/** True when a click on this element belongs to a hold, not to a plain registration. */
export const isHeld = (el: Element) => [...finders].some((find) => find(el) === el);

const off = (el: Element) => el.matches(':disabled') || !!el.closest('[aria-disabled="true"]');

export function listenForHold(
  find: Find,
  settings: (el: Element) => { ms: number } & Pick<HoldOptions, 'onHold' | 'onTap'>,
  effects: HoldEffects,
): () => void {
  let held: { el: Element; done: boolean; stop: () => void; release: () => void } | null = null;

  const end = () => {
    if (!held) return;
    const { stop, release } = held;
    held = null;
    stop();
    release();
  };

  const begin = (el: Element) => {
    end();
    if (off(el)) return;
    const { ms, onHold } = settings(el);
    const stopEffects = effects.begin(el, ms);
    const style = (el as HTMLElement).style;
    // A long press selects text or opens a menu on phones. Only for this press.
    const before = style ? [style.userSelect, style.webkitUserSelect] as const : null;
    if (style) style.userSelect = style.webkitUserSelect = 'none';
    const mine = {
      el,
      done: false,
      stop: () => { clearTimeout(timer); if (!mine.done) stopEffects(); },
      release: () => { if (before) [style.userSelect, style.webkitUserSelect] = before; },
    };
    const timer = setTimeout(() => {
      mine.done = true;
      stopEffects();
      if (!el.isConnected || off(el)) return;
      effects.land(el);
      el.dispatchEvent(new CustomEvent('kerthunk:hold', { bubbles: true }));
      onHold?.(el);
    }, ms);
    held = mine;
  };

  // The click that ends a finished hold must not count as a tap. It comes right
  // after the release, so the memory is short.
  let finished: Element | null = null;
  const remember = (el: Element) => {
    finished = el;
    setTimeout(() => { if (finished === el) finished = null; }, 400);
  };
  const letGo = () => {
    if (held?.done) remember(held.el);
    end();
  };

  const isHoldKey = (event: KeyboardEvent) => event.key === ' ' || event.key === 'Enter';
  const handlers: Record<string, (event: any) => void> = {
    pointerdown(event: PointerEvent) {
      finished = null;
      const el = event.isPrimary === false || event.button !== 0 ? null : find(event.target);
      if (el) begin(el);
    },
    pointerup: letGo,
    pointercancel: end,
    pointermove(event: PointerEvent) {
      if (!held || held.done) return;
      const box = held.el.getBoundingClientRect();
      const slack = 12; // A thumb is never perfectly still.
      if (event.clientX < box.left - slack || event.clientX > box.right + slack
        || event.clientY < box.top - slack || event.clientY > box.bottom + slack) end();
    },
    keydown(event: KeyboardEvent) {
      const el = isHoldKey(event) ? find(event.target) : null;
      if (!el || el !== event.target) return; // Not while typing in a field inside it.
      // Enter clicks on the way down and again on every repeat. Both keys are
      // handled here from start to end instead.
      event.preventDefault();
      if (!event.repeat && held?.el !== el) begin(el);
    },
    keyup(event: KeyboardEvent) {
      if (!held || !isHoldKey(event)) return;
      const { el, done } = held;
      event.preventDefault();
      remember(el); // Some browsers click on Space all the same.
      end();
      if (!done) settings(el).onTap?.(el);
    },
    blur: end,
    contextmenu(event: Event) {
      if (held) event.preventDefault();
    },
    click(event: Event) {
      const el = find(event.target);
      if (!el) return;
      // A short press must not submit a form, follow a link or reach the page's own handler.
      event.preventDefault();
      event.stopImmediatePropagation();
      if (finished === el) finished = null;
      else if (!off(el)) settings(el).onTap?.(el);
    },
  };

  finders.add(find);
  for (const [type, handler] of Object.entries(handlers)) {
    // window, so this runs before a listener on document, whichever came first.
    window.addEventListener(type, handler, { capture: true });
  }
  return () => {
    end();
    finders.delete(find);
    for (const [type, handler] of Object.entries(handlers)) window.removeEventListener(type, handler, { capture: true });
  };
}
