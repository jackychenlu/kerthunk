// Runs the built playground page end to end in jsdom.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { JSDOM, VirtualConsole } from 'jsdom';

const html = await readFile(new URL('../site/dist/index.html', import.meta.url), 'utf8');

function open(hash = '', language = 'en-US') {
  const errors = [];
  const animated = [];
  const virtualConsole = new VirtualConsole();
  virtualConsole.on('jsdomError', (e) => { if (!/Not implemented|parse CSS/.test(e.message)) errors.push(e); });
  const { window } = new JSDOM(html, {
    url: 'https://example.test/play' + hash, runScripts: 'dangerously', virtualConsole,
    beforeParse(w) {
      Object.defineProperty(w.navigator, 'language', { value: language });
      w.matchMedia = () => ({ matches: false, addEventListener() {} });
      w.Element.prototype.animate = function () {
        animated.push(this);
        return { finished: Promise.resolve(), cancel() {} };
      };
    },
  });
  const $ = (id) => window.document.getElementById(id);
  const pick = (id) => $(id).click();
  return { window, $, pick, errors, animated };
}

test('opens without errors, and only the right-hand button moves', () => {
  const { $, errors, animated, window } = open();
  assert.deepEqual(errors, []);
  $('plain').click();
  assert.equal(animated.length, 0);
  $('demo').click();
  assert.deepEqual(animated, [$('demo')]);
  assert.equal($('plain').textContent, $('demo').textContent);
  window.close();
});

test('the code matches the controls and names a preset the library has', () => {
  const { $, pick, window } = open();
  pick('preset-delete');
  pick('weight-light');
  pick('sound');
  $('power').value = 150;
  $('power').dispatchEvent(new window.Event('input', { bubbles: true }));
  assert.equal($('code').textContent,
    "import { kerthunk } from 'kerthunk'\n\nkerthunk('#my-button', 'delete', { weight: 'light', power: 1.5 })");
  assert.equal(window.location.hash, '#delete-light-150-pv');
  window.close();
});

test('hold to confirm: the code changes, a tap explains, and holding lands', async () => {
  const { $, pick, window, errors, animated } = open('#delete-auto-100-pv');
  pick('hold');
  assert.equal(window.location.hash, '#delete-auto-100-pvh');
  assert.match($('code').textContent, /^import \{ hold \} from 'kerthunk'\n\nhold\('#my-button', 'delete', \{\n {2}onHold\(\)/);
  animated.length = 0;
  $('demo').click();
  assert.match($('status').textContent, /Too short/);
  assert.equal(animated.length, 0);
  $('demo').dispatchEvent(new window.MouseEvent('pointerdown', { bubbles: true }));
  await new Promise((resolve) => setTimeout(resolve, 800));
  assert.match($('status').textContent, /^Done/);
  pick('hold');
  $('demo').click();
  assert.match($('code').textContent, /^import \{ kerthunk \}/);
  assert.deepEqual(errors, []);
  window.close();
});

test('combo shows in the code and the link', () => {
  const { $, pick, window } = open('#collect-auto-100-p');
  pick('combo');
  assert.equal(window.location.hash, '#collect-auto-100-pc');
  assert.match($('code').textContent, /combo: true/);
  window.close();
});

test('a shared link restores every setting', () => {
  const { $, window } = open('#error-heavy-40-g');
  assert.equal($('preset-error').checked, true);
  assert.equal($('weight-heavy').checked, true);
  assert.equal($('power').value, '40');
  assert.deepEqual(['sound', 'particles', 'haptics', 'shake'].map((id) => $(id).checked), [false, false, false, true]);
  window.close();
});

test('a broken link falls back to the defaults', () => {
  for (const hash of ['#nope', '#send-huge-100-s', '#send-auto-9999-s', '#send-auto-100-<b>', '#__proto__-auto-1-s']) {
    const { $, errors, window } = open(hash);
    assert.equal($('preset-send').checked, true, hash);
    assert.deepEqual(errors, []);
    window.close();
  }
});

test('both languages fill every label', () => {
  const { $, window } = open('', 'zh-TW');
  assert.equal(window.document.documentElement.lang, 'zh-Hant');
  for (const el of window.document.querySelectorAll('[data-t]')) {
    assert.ok(el.textContent && el.textContent !== 'undefined', el.dataset.t);
    assert.match(el.textContent, /[\u4e00-\u9fff]/, el.dataset.t);
  }
  $('lang').click();
  assert.equal($('demo').textContent, 'Send');
  window.close();
});

test('the sample list adds, ticks and deletes, and keeps keyboard focus in the list', async () => {
  const { $, window } = open();
  $('newTask').value = '<b>hi</b>';
  $('add').querySelector('button').click();
  const items = () => [...$('tasks').children];
  assert.equal(items().length, 4);
  assert.equal(items()[3].querySelector('span').textContent, '<b>hi</b>');
  const del = items()[0].lastElementChild;
  del.focus();
  del.click();
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.equal(items().length, 3);
  assert.equal(window.document.activeElement, items()[0].lastElementChild);
  window.close();
});
