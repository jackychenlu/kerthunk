import assert from 'node:assert/strict';
import { test } from 'node:test';
import { keyframes, poseAt } from '../dist/motion.js';
import { MAX_PARTICLES, spawn, step } from '../dist/particles.js';
import { presets, resolve, weights } from '../dist/recipes.js';

const names = Object.keys(presets);
const box = { left: 100, top: 100, width: 120, height: 40 };

test('there are three weights and eight presets', () => {
  assert.deepEqual(Object.keys(weights), ['light', 'medium', 'heavy']);
  assert.equal(names.length, 8);
});

test('every number in a weight grows from light to heavy, except pitch, which drops', () => {
  for (const key of Object.keys(weights.light)) {
    const [a, b, c] = ['light', 'medium', 'heavy'].map((w) => weights[w][key]);
    assert.ok(key === 'pitch' ? a > b && b > c : a < b && b < c, key);
  }
});

test('every preset starts squashed, holds for the hit-stop and ends exactly at rest', () => {
  for (const name of names) for (const weight of Object.keys(weights)) {
    const r = resolve(name, { weight });
    const frames = keyframes(r);
    assert.equal(frames[0].transform, frames[1].transform, `${name} holds`);
    assert.ok(Math.abs(frames[1].offset * (r.stop + r.settle) - r.stop) < 1e-6, `${name} holds for stop ms`);
    assert.equal(frames.at(-1).transform, 'translate(0px, 0px) scale(1, 1)');
    assert.equal(frames.at(-1).offset, 1);
    frames.reduce((prev, f) => (assert.ok(f.offset >= prev.offset), f));
  }
});

test('movement stays small even at full power', () => {
  for (const name of names) {
    const r = resolve(name, { weight: 'heavy', power: 2 });
    for (let t = 0; t <= 1; t += 0.01) {
      const p = poseAt(r, t);
      assert.ok(Math.hypot(p.x, p.y) <= 48, `${name} moved ${Math.hypot(p.x, p.y)}px`);
      assert.ok(p.sy >= 0.7 && p.sy <= 1.3 && p.sx <= 1.3, `${name} scale`);
    }
  }
});

test('power is clamped to 0..2 and scales the effect', () => {
  assert.equal(resolve('delete', { power: 99 }).press, resolve('delete', { power: 2 }).press);
  assert.equal(resolve('delete', { power: NaN }).press, resolve('delete').press);
  assert.equal(resolve('delete', { power: 0 }).squash, 0);
  assert.ok(resolve('delete', { power: 0.5 }).stop < resolve('delete').stop);
});

test('zero power still gives valid keyframes', () => {
  const offsets = keyframes(resolve('tap', { power: 0 })).map((f) => f.offset);
  assert.ok(offsets.every(Number.isFinite));
});

test('unknown names fail with a message that lists the choices', () => {
  assert.throws(() => resolve('explode'), /unknown preset "explode".*levelup/);
  assert.throws(() => resolve('toString'), /unknown preset/);
  assert.throws(() => resolve('tap', { weight: 'huge' }), /light, medium or heavy/);
});

test('particles start on the edge of the element, never over its label', () => {
  for (const name of names) {
    const made = spawn(resolve(name, { weight: 'heavy' }), box, ['red']);
    assert.equal(made.length, presets[name].burst ? weights.heavy.particles : 0, name);
    for (const p of made) {
      const inside = p.x > 101 && p.x < 219 && p.y > 101 && p.y < 139;
      assert.ok(!inside, `${name} spawned at ${p.x},${p.y}`);
    }
  }
});

test('every particle dies within a second', () => {
  for (const p of spawn(resolve('levelup', { power: 2 }), box, ['red'])) {
    let time = 0;
    while (step(p, 1 / 60)) time += 1 / 60;
    assert.ok(time < 1);
  }
  assert.ok(MAX_PARTICLES <= 200);
});

test('vibration patterns are whole, non-negative and short', () => {
  for (const name of names) {
    const { buzz } = resolve(name, { weight: 'heavy', power: 2 });
    assert.ok(buzz.every((ms) => Number.isInteger(ms) && ms >= 0));
    assert.equal(buzz.length % 2, 1, `${name} ends on a pause`);
    assert.ok(buzz.reduce((a, b) => a + b) < 400, name);
  }
});
