import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { button, log, reset, state } from './setup.mjs';

const { auto, configure, hit, isMuted, kerthunk, mute } = await import('../dist/index.js');
const defaults = configure({});

beforeEach(() => {
  reset();
  mute(false);
  configure(defaults);
});

const click = (el) => el.click();

test('one line gives a button feedback, and the returned function removes it', () => {
  const el = button();
  const off = kerthunk(el, 'send');
  click(el);
  assert.equal(log.animations.length, 1);
  off();
  state.now += 1000;
  click(el);
  assert.equal(log.animations.length, 1);
});

test('a selector also covers buttons added later', () => {
  const off = kerthunk('.later', 'send');
  click(button('<button class="later"><span>Go</span></button>').firstElementChild);
  assert.equal(log.animations.length, 1);
  assert.equal(log.animations[0].el.className, 'later');
  off();
});

test('a typo fails at once, not on the first click', () => {
  assert.throws(() => kerthunk(button(), 'sned'), /unknown preset/);
  assert.throws(() => kerthunk('..bad', 'send'));
});

test("the page's own click handler runs in the same turn, and nothing is swallowed", () => {
  const el = button();
  let calls = 0;
  let prevented;
  kerthunk(el, 'delete');
  el.addEventListener('click', () => { calls++; });
  document.body.addEventListener('click', (e) => { calls++; prevented = e.defaultPrevented; }, { once: true });
  click(el);
  assert.equal(calls, 2);
  assert.equal(prevented, false);
});

test('focus stays where it was, and the element keeps its attributes', () => {
  const el = button();
  kerthunk(el, 'levelup');
  el.focus();
  const before = el.outerHTML;
  click(el);
  assert.equal(document.activeElement, el);
  assert.equal(el.outerHTML, before);
});

test('disabled and aria-disabled buttons stay still', () => {
  const off = kerthunk('button', 'send');
  click(button('<button disabled>Go</button>'));
  click(button('<button aria-disabled="true">Go</button>'));
  click(button('<fieldset disabled><button>Go</button></fieldset>').firstElementChild);
  assert.equal(log.animations.length, 0);
  off();
});

test('two registrations on one button give one hit', () => {
  const offAuto = auto();
  const el = button('<button data-kerthunk="delete">Go</button>');
  const off = kerthunk(el, 'send');
  click(el);
  assert.equal(log.animations.length, 1);
  off();
  offAuto();
});

test('auto() reads the attributes, ignores bad ones, and can be undone', () => {
  const off = auto();
  click(button('<button data-kerthunk="delete" data-kerthunk-weight="light" data-kerthunk-power="0.5">Go</button>'));
  click(button('<button data-kerthunk="nope" data-kerthunk-weight="huge">Go</button>'));
  assert.equal(log.animations.length, 2);
  off();
  click(button('<button data-kerthunk="delete">Go</button>'));
  assert.equal(log.animations.length, 2);
});

test('holding Enter cannot stack hits', () => {
  const el = button();
  kerthunk(el, 'error');
  for (let i = 0; i < 30; i++) {
    click(el);
    state.now += 33;
  }
  assert.ok(log.animations.length <= 15, String(log.animations.length));
  assert.equal(log.animations.filter((a) => a.playState === 'running').length, 1);
});

test('reduced motion: no movement, particles or vibration, and under three flashes a second', () => {
  state.reduced = true;
  const el = button();
  const stage = button('<div></div>');
  kerthunk(el, 'delete', { stage });
  for (let i = 0; i < 30; i++) {
    click(el);
    state.now += 33;
  }
  assert.ok(log.animations.length >= 1 && log.animations.length <= 3);
  for (const a of log.animations) {
    assert.equal(a.el, el);
    assert.ok(a.frames.every((f) => !('transform' in f)));
  }
  assert.equal(log.vibrations.length, 0);
  assert.equal(document.querySelector('canvas'), null);
});

test('an app can force the reduced version, but cannot override the system', () => {
  configure({ reducedMotion: 'always' });
  hit(button(), 'delete');
  assert.ok(!('transform' in log.animations[0].frames[0]));
  state.reduced = true;
  configure({ reducedMotion: 'never' });
  hit(button(), 'delete');
  assert.ok(!('transform' in log.animations[1].frames[0]));
});

test('sound is off until asked for, and no audio context is made before that', () => {
  hit(button(), 'success');
  assert.equal(log.contexts, 0);
  hit(button(), 'success', { sound: true });
  assert.equal(log.contexts, 1);
  assert.equal(log.notes.length, 2);
});

test('mute wins over a button that asks for sound', () => {
  mute();
  assert.equal(isMuted(), true);
  hit(button(), 'success', { sound: true });
  assert.equal(log.notes.length, 0);
  mute(false);
  hit(button(), 'success', { sound: true });
  assert.equal(log.notes.length, 2);
});

test('sound still plays with reduced motion, since mute is what controls it', () => {
  state.reduced = true;
  hit(button(), 'success', { sound: true });
  assert.equal(log.notes.length, 2);
});

test('every preset can be played at every weight', () => {
  for (const preset of ['tap', 'toggle', 'collect', 'send', 'success', 'error', 'delete', 'levelup'])
    for (const weight of ['light', 'medium', 'heavy']) {
      const before = log.notes.length;
      hit(button(), preset, { weight, sound: true, power: 0.05 });
      assert.ok(log.notes.length > before, `${preset} ${weight}`);
    }
});

test('vibration follows its switch', () => {
  hit(button(), 'delete');
  assert.equal(log.vibrations.length, 1);
  hit(button(), 'delete', { haptics: false });
  assert.equal(log.vibrations.length, 1);
});

test('particles draw on one canvas that ignores the pointer, then clean up', async () => {
  hit(button(), 'delete');
  hit(button(), 'levelup');
  const all = document.querySelectorAll('canvas');
  assert.equal(all.length, 1);
  assert.equal(all[0].style.pointerEvents, 'none');
  assert.equal(all[0].getAttribute('aria-hidden'), 'true');
  for (let i = 0; i < 60; i++) {
    state.now += 33;
    await new Promise((resolve) => requestAnimationFrame(resolve));
  }
  assert.ok(log.draws > 0);
  assert.equal(document.querySelector('canvas'), null);
});

test('a handler that removes the button does not break the hit', () => {
  const el = button();
  kerthunk(el, 'delete');
  el.addEventListener('click', () => el.remove());
  assert.doesNotThrow(() => click(el));
  assert.ok(document.querySelector('canvas'));
});

test('finished resolves on finish and on cancel', async () => {
  const one = hit(button(), 'send');
  log.animations[0].finish();
  await one.finished;
  const two = hit(button(), 'send');
  two.cancel();
  await two.finished;
});

test('the stage shakes without scaling, and its animations freeze and resume at their own speed', async () => {
  const stage = button('<div></div>');
  const spinner = { playState: 'running', playbackRate: 0.5 };
  const paused = { playState: 'paused', playbackRate: 1 };
  stage.getAnimations = () => [spinner, paused];
  hit(button(), 'delete', { stage });
  assert.equal(log.animations.length, 2);
  assert.ok(log.animations[1].frames.every((f) => !f.transform.includes('scale')));
  assert.equal(spinner.playbackRate, 0);
  assert.equal(paused.playbackRate, 1);
  hit(button(), 'delete', { stage }); // A second hit must not record 0 as the speed to return to.
  await new Promise((resolve) => setTimeout(resolve, 140));
  assert.equal(spinner.playbackRate, 0.5);
});

test('a browser without these features still gets its click', () => {
  const { animate } = window.Element.prototype;
  delete window.Element.prototype.animate;
  const el = button();
  let clicked = false;
  kerthunk(el, 'delete');
  el.addEventListener('click', () => { clicked = true; });
  assert.doesNotThrow(() => click(el));
  assert.ok(clicked);
  window.Element.prototype.animate = animate;
});

test('power 0 does nothing', () => {
  hit(button(), 'delete', { power: 0, sound: true });
  assert.equal(log.animations.length + log.notes.length + log.vibrations.length, 0);
});
