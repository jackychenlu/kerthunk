// jsdom has no Web Animations, canvas, audio or vibration, so each is a recorder.
import { after } from 'node:test';
import { JSDOM } from 'jsdom';

export const log = { animations: [], vibrations: [], notes: [], contexts: 0, draws: 0 };
export const state = { reduced: false, now: 1000 };

const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true, url: 'https://example.test/' });
const { window } = dom;

window.matchMedia = (query) => ({ matches: state.reduced && query.includes('reduce') });
window.Element.prototype.animate = function (frames, options) {
  let settle;
  const animation = {
    el: this, frames, options, playState: 'running', playbackRate: 1,
    finished: new Promise((resolve, reject) => { settle = { resolve, reject }; }),
    cancel() { this.playState = 'idle'; settle.reject(new Error('AbortError')); },
    finish() { this.playState = 'finished'; settle.resolve(); },
  };
  animation.finished.catch(() => {});
  log.animations.push(animation);
  return animation;
};
window.HTMLCanvasElement.prototype.getContext = () => new Proxy({}, {
  get: (_, key) => (key === 'fillRect' || key === 'stroke' ? () => { log.draws++; } : () => {}),
  set: () => true,
});

const param = () => ({
  value: 0,
  cancelScheduledValues() {},
  setTargetAtTime() {},
  setValueAtTime(v) { this.value = v; this.points = [...(this.points ?? []), v]; },
  exponentialRampToValueAtTime(v) {
    if (!(v > 0)) throw new RangeError('ramp target must be positive');
    this.points = [...(this.points ?? []), v];
  },
});
const node = (extra) => ({ connect: (next) => next, disconnect() {}, ...extra });
class AudioContext {
  state = 'running'; currentTime = 0; sampleRate = 8000; destination = node();
  constructor() { log.contexts++; }
  resume() { return Promise.resolve(); }
  createGain() { return node({ gain: param() }); }
  createDynamicsCompressor() {
    return node({ threshold: param(), ratio: param(), attack: param(), release: param() });
  }
  createBuffer(_, length) { return { getChannelData: () => new Float32Array(length) }; }
  createBiquadFilter() { return node({ frequency: param() }); }
  #source(kind) {
    const s = node({ frequency: param(), start(at) { log.notes.push({ kind, at, s }); }, stop() { s.onended?.(); } });
    return s;
  }
  createOscillator() { return this.#source('tone'); }
  createBufferSource() { return this.#source('noise'); }
}

const define = (key, value) => Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
define('window', window);
define('document', window.document);
define('Element', window.Element);
define('CustomEvent', window.CustomEvent);
define('getComputedStyle', window.getComputedStyle.bind(window));
define('requestAnimationFrame', window.requestAnimationFrame.bind(window));
define('cancelAnimationFrame', window.cancelAnimationFrame.bind(window));
define('AudioContext', AudioContext);
define('navigator', { vibrate: (p) => log.vibrations.push(p), userActivation: { hasBeenActive: true } });
// A clock the tests move by hand, so rate limits don't need real waiting.
define('performance', { now: () => state.now });

export function button(html = '<button type="button">Go</button>') {
  const host = document.createElement('div');
  host.innerHTML = html;
  document.body.append(host);
  return host.firstElementChild;
}

export function reset() {
  document.body.innerHTML = '';
  log.animations.length = log.vibrations.length = log.notes.length = 0;
  log.draws = 0;
  state.reduced = false;
  state.now += 10_000;
}

// The clock only moves by hand, so a burst left on screen would keep the process alive.
after(() => window.close());
