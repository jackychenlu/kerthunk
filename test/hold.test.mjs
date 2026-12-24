import assert from 'node:assert/strict';
import { beforeEach, mock, test } from 'node:test';
import { button, log, reset, state } from './setup.mjs';

const { auto, configure, definePreset, hit, hold, kerthunk, mute, presets } = await import('../dist/index.js');
const defaults = configure({});
let undo = [];

mock.timers.enable({ apis: ['setTimeout'] });
beforeEach(() => {
  for (const off of undo) off();
  undo = [];
  mock.timers.tick(1000);
  reset();
  mute(false);
  configure(defaults);
});

const fire = (el, type, init = {}) => {
  const Kind = type.startsWith('key') ? window.KeyboardEvent : window.MouseEvent;
  const event = new Kind(type, { bubbles: true, cancelable: true, ...init });
  el.dispatchEvent(event);
  return event;
};
const wait = (ms) => { state.now += ms; mock.timers.tick(ms); };
function setUp(options = {}, html) {
  const el = button(html);
  const calls = [];
  el.addEventListener('click', () => calls.push('click'));
  el.addEventListener('kerthunk:hold', () => calls.push('event'));
  undo.push(hold(el, 'delete', { onHold: (x) => calls.push(x === el ? 'hold' : 'wrong element'), onTap: () => calls.push('tap'), ...options }));
  return { el, calls };
}

test('holding long enough runs the action once, and the click after it does nothing', () => {
  const { el, calls } = setUp();
  fire(el, 'pointerdown');
  wait(699);
  assert.deepEqual(calls, []);
  wait(1);
  assert.deepEqual(calls, ['event', 'hold']);
  assert.equal(log.animations.length, 2, 'the fill, then the hit');
  assert.equal(log.animations[0].options.duration, 700);
  fire(el, 'pointerup');
  const click = fire(el, 'click');
  assert.equal(click.defaultPrevented, true);
  assert.deepEqual(calls, ['event', 'hold']);
});

test('letting go early only counts as a tap', () => {
  const { el, calls } = setUp();
  fire(el, 'pointerdown');
  wait(300);
  fire(el, 'pointerup');
  fire(el, 'click');
  wait(2000);
  assert.deepEqual(calls, ['tap']);
  assert.equal(log.animations[0].playState, 'idle', 'the fill is gone');
  assert.equal(log.vibrations.length, 0);
});

test('a tap right after a finished hold still counts', () => {
  const { el, calls } = setUp();
  fire(el, 'pointerdown');
  wait(700);
  fire(el, 'pointerup');
  wait(100);
  fire(el, 'pointerdown');
  fire(el, 'pointerup');
  fire(el, 'click');
  assert.deepEqual(calls, ['event', 'hold', 'tap']);
});

for (const key of [' ', 'Enter']) {
  test(`the keyboard holds too (${key === ' ' ? 'Space' : key})`, () => {
    const { el, calls } = setUp();
    fire(el, 'keydown', { key });
    for (let i = 0; i < 7; i++) {
      wait(100);
      assert.equal(fire(el, 'keydown', { key, repeat: true }).defaultPrevented, true);
    }
    assert.deepEqual(calls, ['event', 'hold']);
    fire(el, 'keyup', { key });
    fire(el, 'click'); // what a browser may still send for Space
    assert.deepEqual(calls, ['event', 'hold']);
    wait(1000);
    fire(el, 'keydown', { key });
    wait(100);
    fire(el, 'keyup', { key });
    fire(el, 'click');
    assert.deepEqual(calls, ['event', 'hold', 'tap']);
  });
}

test('a click without a press, as a screen reader sends it, asks instead of acting', () => {
  const { el, calls } = setUp();
  fire(el, 'click');
  assert.deepEqual(calls, ['tap']);
});

test('sliding off, losing focus, a cancelled touch and a second mouse button all stop it', () => {
  for (const stop of [
    (el) => fire(el, 'pointermove', { clientX: 200, clientY: 5 }),
    () => window.dispatchEvent(new window.Event('blur')),
    (el) => fire(el, 'pointercancel'),
  ]) {
    const { el, calls } = setUp();
    fire(el, 'pointerdown');
    fire(el, 'pointermove', { clientX: 5, clientY: 5 }); // a small wobble is fine
    wait(300);
    stop(el);
    wait(2000);
    assert.deepEqual(calls, []);
  }
  const { el, calls } = setUp();
  fire(el, 'pointerdown', { button: 2 });
  wait(2000);
  assert.deepEqual(calls, []);
});

test('disabled buttons do nothing, also when disabled halfway', () => {
  const { el, calls } = setUp({}, '<button type="button" aria-disabled="true">Go</button>');
  fire(el, 'pointerdown');
  wait(2000);
  fire(el, 'click');
  assert.deepEqual(calls, []);
  el.removeAttribute('aria-disabled');
  fire(el, 'pointerdown');
  wait(300);
  el.setAttribute('aria-disabled', 'true');
  wait(2000);
  assert.deepEqual(calls, []);
});

test('it leaves no style behind, and stops listening when undone', () => {
  const el = button('<button type="button" style="user-select: all">Go</button>');
  const off = hold(el, 'delete');
  fire(el, 'pointerdown');
  assert.equal(el.style.userSelect, 'none');
  fire(el, 'pointerup');
  assert.equal(el.style.userSelect, 'all');
  off();
  assert.equal(fire(el, 'click').defaultPrevented, false);
  fire(el, 'pointerdown');
  wait(1000);
  assert.equal(log.animations.length, 1);
});

test('undoing mid-hold cancels it', () => {
  let ran = 0;
  const el = button();
  const off = hold(el, 'delete', { onHold: () => ran++ });
  fire(el, 'pointerdown');
  off();
  wait(1000);
  assert.equal(ran, 0);
});

test('reduced motion keeps the fill and drops the shiver', () => {
  const { el, calls } = setUp();
  fire(el, 'pointerdown');
  assert.ok(log.animations[0].frames.every((f) => 'transform' in f && 'boxShadow' in f));
  fire(el, 'pointercancel');
  state.reduced = true;
  fire(el, 'pointerdown');
  assert.ok(log.animations[1].frames.every((f) => 'boxShadow' in f && !('transform' in f)));
  wait(700);
  assert.deepEqual(calls, ['event', 'hold']);
  assert.equal(log.vibrations.length, 0);
});

test('the time to hold is kept within reason', () => {
  for (const [ms, expected] of [[undefined, 700], [1200, 1200], [1, 200], [1e9, 5000], ['x', 700]]) {
    const { el } = setUp({ ms });
    fire(el, 'pointerdown');
    assert.equal(log.animations.at(-1).options.duration, expected);
    fire(el, 'pointercancel');
  }
});

test('sound climbs during the hold only when sound is on', () => {
  const { el } = setUp({ sound: true });
  fire(el, 'pointerdown');
  assert.equal(log.notes.length, 1);
  fire(el, 'pointercancel');
  mute();
  fire(el, 'pointerdown');
  assert.equal(log.notes.length, 1);
});

test('from HTML: data-kerthunk-hold', () => {
  undo.push(auto());
  const el = button('<button type="button" data-kerthunk="delete" data-kerthunk-hold="400"><b>Go</b></button>');
  let clicks = 0;
  let holds = 0;
  el.addEventListener('click', () => clicks++);
  document.body.addEventListener('kerthunk:hold', () => holds++, { once: true });
  fire(el.firstChild, 'pointerdown');
  wait(400);
  fire(el.firstChild, 'pointerup');
  fire(el.firstChild, 'click');
  assert.deepEqual([clicks, holds, log.animations.length], [0, 1, 2]);
});

test('a plain registration does not also fire on a held button', () => {
  undo.push(kerthunk('button', 'tap'));
  const { el } = setUp();
  fire(el, 'click');
  assert.equal(log.animations.length, 0);
});

test('combo: quick repeats climb in pitch and power, then start over', () => {
  const el = button();
  const pitch = () => {
    log.notes.length = 0;
    hit(el, 'collect', { sound: true, combo: true });
    return log.notes[0].s.frequency.points[0];
  };
  const heard = [];
  for (let i = 0; i < 10; i++) { heard.push(pitch()); state.now += 200; }
  // Each hit drifts by up to 3%; the first steps are 12% apart or more.
  for (let i = 1; i < 9; i++) assert.ok(heard[i] > heard[i - 1], heard.join());
  assert.ok(Math.abs(heard[9] / heard[8] - 1) < 0.07, 'stops at the top');
  state.now += 1500;
  assert.ok(pitch() < heard[1]);
});

test('without combo the pitch stays put', () => {
  const el = button();
  for (let i = 0; i < 6; i++) { hit(el, 'collect', { sound: true }); state.now += 200; }
  const first = log.notes.filter((_, i) => i % 2 === 0).map((n) => n.s.frequency.points[0]);
  assert.ok(Math.max(...first) / Math.min(...first) < 1.07);
});

test('a preset of your own works everywhere a name does', () => {
  assert.equal(definePreset('launch', { from: 'send', weight: 'heavy', lunge: 6 }), 'launch');
  assert.equal(presets.launch.lunge, 6);
  assert.deepEqual(presets.launch.sound, presets.send.sound);
  undo.push(auto());
  const el = button('<button data-kerthunk="launch">Go</button>');
  el.click();
  assert.equal(log.animations[0].options.duration, 80 + 430);
  definePreset('launch', { from: 'launch', weight: 'light' });
  assert.equal(presets.launch.weight, 'light');
  assert.equal(presets.launch.lunge, 6);
});

test('mistakes in a preset throw when it is defined', () => {
  const note = { kind: 'tone', wave: 'sine', from: 400, to: 200, at: 0, len: 0.1, gain: 1 };
  for (const [name, changes, message] of [
    ['tap', {}, /built in/],
    ['a b', {}, /cannot be/],
    ['constructor', {}, /cannot be/],
    ['x', { from: 'nope' }, /unknown preset/],
    ['x', { colour: 'red' }, /no "colour"/],
    ['x', { weight: 'huge' }, /weight/],
    ['x', { shake: 3 }, /shake/],
    ['x', { buzz: [-1] }, /buzz/],
    ['x', { burst: { shape: 'star' } }, /burst/],
    ['x', { sound: [{ ...note, to: 0 }] }, /above 0/],
    ['x', { sound: [{ ...note, wave: 'saw' }] }, /wave/],
  ]) assert.throws(() => definePreset(name, changes), message, `${name} ${JSON.stringify(changes)}`);
  assert.equal('x' in presets, false);
  definePreset('quiet-one', { sound: [note], burst: null });
  note.to = 0;
  assert.equal(presets['quiet-one'].sound[0].to, 200, 'later changes to your object do not reach in');
});
