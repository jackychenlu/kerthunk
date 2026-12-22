import type { Recipe } from './recipes.js';
import type { Burst } from './types.js';

export interface Particle {
  x: number; y: number; vx: number; vy: number;
  size: number; spin: number; turn: number;
  age: number; life: number;
  gravity: number; shape: Burst['shape']; color: string;
}

export interface Box { left: number; top: number; width: number; height: number }

/** Hard ceiling, however many buttons are hammered at once. */
export const MAX_PARTICLES = 160;
const DRAG = 2.6;

/** Particles start on the element's edge and fly away from it, so the label stays readable. */
export function spawn(r: Recipe, box: Box, colors: readonly string[], random: () => number = Math.random): Particle[] {
  const burst = r.preset.burst;
  if (!burst || !colors.length) return [];
  const cx = box.left + box.width / 2;
  const cy = box.top + box.height / 2;
  const out: Particle[] = [];
  for (let i = 0; i < r.particles; i++) {
    const jitter = (random() - 0.5) * burst.spread;
    const deg = burst.angle === null ? ((i + random()) / r.particles) * 360 : burst.angle + jitter;
    const a = (deg * Math.PI) / 180;
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    let x: number;
    let y: number;
    if (burst.angle === null) {
      // Outward: leave from where this direction crosses the edge.
      const reach = Math.min(
        Math.abs(dx) > 1e-6 ? box.width / 2 / Math.abs(dx) : Infinity,
        Math.abs(dy) > 1e-6 ? box.height / 2 / Math.abs(dy) : Infinity,
      );
      x = cx + dx * reach;
      y = cy + dy * reach;
    } else {
      // One way: leave from anywhere along the side that faces it, not from a single point.
      const slide = (random() - 0.5) * 0.8;
      const main = (burst.angle * Math.PI) / 180;
      const side = [Math.round(Math.cos(main)), Math.round(Math.sin(main))] as const;
      x = cx + (side[0] ? side[0] / 2 : slide) * box.width;
      y = cy + (side[1] ? side[1] / 2 : slide) * box.height;
    }
    const speed = burst.speed * (0.55 + random() * 0.6);
    out.push({
      x,
      y,
      vx: dx * speed,
      vy: dy * speed,
      size: 3 + random() * 3,
      turn: random() * Math.PI,
      spin: (random() - 0.5) * 14,
      age: 0,
      life: 0.32 + random() * 0.28,
      gravity: burst.gravity,
      shape: burst.shape,
      color: colors[i % colors.length]!,
    });
  }
  return out;
}

/** Advance one particle. Returns false once it is spent. */
export function step(p: Particle, dt: number): boolean {
  const drag = Math.exp(-DRAG * dt);
  p.vx *= drag;
  p.vy = p.vy * drag + p.gravity * dt;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.turn += p.spin * dt;
  p.age += dt;
  return p.age < p.life;
}

function draw(ctx: CanvasRenderingContext2D, p: Particle) {
  const left = 1 - p.age / p.life;
  ctx.globalAlpha = Math.min(1, left * 2);
  ctx.fillStyle = ctx.strokeStyle = p.color;
  if (p.shape === 'spark') {
    const v = Math.hypot(p.vx, p.vy) || 1;
    const len = p.size * 3 * left;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x - (p.vx / v) * len, p.y - (p.vy / v) * len);
    ctx.stroke();
    return;
  }
  const s = p.size * (0.4 + 0.6 * left);
  if (p.shape === 'plus') {
    ctx.fillRect(p.x - s, p.y - s / 3, s * 2, (s * 2) / 3);
    ctx.fillRect(p.x - s / 3, p.y - s, (s * 2) / 3, s * 2);
    return;
  }
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.turn);
  ctx.fillRect(-s, -s * 0.6, s * 2, s * 1.2);
  ctx.restore();
}

let canvas: HTMLCanvasElement | null = null;
let live: Particle[] = [];
let last = 0;
let raf = 0;

function open(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.setAttribute('aria-hidden', 'true');
  // Set property by property: a <style> tag or style attribute would trip a strict CSP.
  Object.assign(c.style, {
    position: 'fixed', inset: '0', width: '100%', height: '100%',
    maxWidth: 'none', maxHeight: 'none', margin: '0', padding: '0', border: '0',
    background: 'transparent', pointerEvents: 'none', zIndex: '2147483647',
  });
  // As a manual popover it can also sit above an open modal dialog.
  if (typeof c.showPopover === 'function') c.setAttribute('popover', 'manual');
  document.body.append(c);
  return c;
}

/** Re-entering the top layer puts the canvas above a dialog opened since the last burst. */
function raise(c: HTMLCanvasElement) {
  if (!c.hasAttribute('popover')) return;
  try {
    if (c.matches(':popover-open')) c.hidePopover();
    c.showPopover();
  } catch {
    c.removeAttribute('popover'); // Falls back to plain z-index stacking.
  }
}

function close() {
  cancelAnimationFrame(raf);
  raf = 0;
  live = [];
  canvas?.remove();
  canvas = null;
}

function frame(now: number) {
  const ctx = canvas?.getContext('2d');
  // A hidden tab stops the clock. Drop the burst rather than finish it later.
  if (!canvas || !ctx || document.hidden) return close();
  // Capped, so a slow frame doesn't throw particles across the page.
  const dt = Math.min(0.034, Math.max(0, (now - last) / 1000));
  last = now;
  live = live.filter((p) => step(p, dt));
  if (!live.length) return close();
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  const w = Math.round(canvas.clientWidth * ratio);
  const h = Math.round(canvas.clientHeight * ratio);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, w, h);
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  for (const p of live) draw(ctx, p);
  raf = requestAnimationFrame(frame);
}

export function emit(particles: Particle[]) {
  if (!particles.length) return;
  // Client-side navigation may have replaced the whole body mid-burst.
  if (canvas && !canvas.isConnected) close();
  live = live.concat(particles).slice(-MAX_PARTICLES);
  canvas ??= open();
  raise(canvas);
  if (!raf) {
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }
}

const clear = (color: string) => !color || color === 'transparent' || /[,/]\s*0(\.0+)?%?\s*\)$/.test(color);

/** Colours from the element itself, so a burst matches the site without any setup. */
export function colorsOf(el: Element): string[] {
  const style = getComputedStyle(el);
  const fill = style.backgroundColor;
  const text = style.color || '#888';
  return clear(fill) ? [text] : [fill, fill, text];
}
