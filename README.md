<div align="center">

<h1>kerthunk 🔨</h1>

<p align="center">
  <img src="https://img.shields.io/badge/dependencies-none-17120f?style=for-the-badge" alt="dependencies: none">
  <img src="https://img.shields.io/badge/audio%20and%20image%20files-none-ff5a1f?style=for-the-badge" alt="audio and image files: none">
  <img src="https://img.shields.io/badge/node-22%2B%20to%20build-339933?style=for-the-badge" alt="node: 22+ to build">
  <img src="https://img.shields.io/badge/license-MIT-17120f?style=for-the-badge" alt="license: MIT">
</p>

<h3>English | <a href="README.zh-TW.md">繁體中文</a></h3>

<b>One line</b> gives an ordinary web button some weight.

<br>

![The same button twice: on the left untouched, on the right with kerthunk's hit-stop, shake and particles](docs/compare.gif)

</div>

```js
import { kerthunk } from 'kerthunk'

kerthunk('#delete', 'delete')
```

Games make a button feel solid by lining up several small things in the same instant: a short freeze, a squash, a shake, a few particles, a sound and a buzz. kerthunk does that for ordinary HTML buttons, with the timing already matched. It has no dependencies and ships no audio or image files.

## Features 🎯

- [x] **Eight presets** for what the button does, from a light `tap` to a heavy `delete`
- [x] **From JavaScript or HTML:** one call, or a `data-kerthunk` attribute
- [x] **At the moment you choose**, for example when the server answers
- [x] **Hold to confirm** for steps that are hard to undo
- [x] **Combos** that climb when the button is pressed quickly
- [x] **Your own presets**, checked as soon as you define them
- [x] **Never delays your click handler:** the freeze is visual only
- [x] **Respects reduced motion**, and sound is off until you turn it on
- [x] **A playground** to try every setting and copy the code

## The playground 📺

![The playground: a plain button beside the same button with kerthunk, and the presets, weights and parts to choose below](docs/playground.png)

Pick what the button does, set the weight and the strength, press both buttons to compare, and copy the code. To open it, build it once and open `site/dist/index.html`:

```sh
git clone https://github.com/jackychenlu/kerthunk.git
cd kerthunk
npm install
```

## Requirements 📦

| You need | For |
| :-- | :-- |
| A page with ordinary HTML buttons | Everything |
| npm, or a copied `dist/kerthunk.min.js` | Getting it into your project |
| Node 22 or later | Building it or running the tests |

## Install 🚀

It is not on npm. Install it from GitHub:

```sh
npm install --allow-git=root github:jackychenlu/kerthunk
```

npm 12 refuses GitHub packages without that flag; older versions ignore it. It may also warn about a blocked install script. That is fine: the package arrives already built.

No bundler? Run `npm install` in a copy of this repository and take `dist/kerthunk.min.js`. In a `<script>` tag it gives you a global `Kerthunk`. `site/dist/index.html` is a playground where you can try every setting and copy the code.

## How it works 🧭

```mermaid
flowchart LR
    A["Click, Enter or Space<br>or your own hit()"] --> P["Preset and weight<br>one set of numbers"]
    P --> S1["Hit-stop<br>a short freeze"]
    P --> S2["Squash, shake, lift"]
    P --> S3["Particles"]
    P --> S4["Sound, if turned on"]
    P --> S5["Buzz, on Android"]
    A --> H["Your click handler<br>runs at once"]
```

One set of numbers drives all the parts, so they stay matched when you change the weight. Your own code never waits for them.

## Presets and weights ⚖️

| Preset | For | Weight |
|---|---|---|
| `tap` | any plain button | light |
| `toggle` | switches, checkboxes | light |
| `collect` | like, save, add to cart | light |
| `send` | submit, post, share | medium |
| `success` | saved, paid, done | medium |
| `error` | rejected, invalid | medium |
| `delete` | remove, clear | heavy |
| `levelup` | upgrade, unlock, milestone | heavy |

Each preset has a usual weight, and you can override it:

```js
kerthunk('.row-delete', 'delete', { weight: 'light', power: 0.8 })
```

## Usage 🎮

**On click.** A selector also covers buttons added later. The call returns a function that undoes it.

```js
const off = kerthunk('.buy', 'send')
```

**From HTML.**

```html
<button data-kerthunk="send">Send</button>
<script type="module">
  import { auto } from 'kerthunk'
  auto()
</script>
```

**At a moment you choose**, such as when the server answers:

```js
import { hit } from 'kerthunk'

const saved = await save()
hit(button, saved ? 'success' : 'error')
```

`hit` returns `{ finished, cancel }`, so you can wait before removing an element:

```js
await hit(row, 'delete').finished
row.remove()
```

### Hold to confirm

For steps that are hard to undo. The button fills up and shivers while it is held, and lands with full weight:

```js
import { hold } from 'kerthunk'

hold('#wipe', 'delete', {
  ms: 900,
  onHold: () => wipe(),
  onTap: () => confirmDialog.showModal(),
})
```

Letting go early, sliding off or losing focus cancels it. Enter and Space can be held too. `onTap` runs after a short press, and when a screen reader or switch clicks the button without holding. Give those people another way to confirm there.

In HTML, add `data-kerthunk-hold="900"` and listen for the `kerthunk:hold` event. Plain clicks on these buttons are swallowed, so nothing happens by accident.

### Combos

With `combo: true` (or `data-kerthunk-combo`), quick repeats climb: each hit within a second of the last sounds higher and lands a little harder, up to eight steps.

```js
kerthunk('.coin', 'collect', { combo: true, sound: true })
```

### Your own presets

Start from a built-in one and change what you like. The name then works everywhere, `data-kerthunk` included.

```js
import { definePreset } from 'kerthunk'

definePreset('launch', { from: 'send', weight: 'heavy', lunge: 6 })
```

You can change `weight`, `squash`, `shake`, `lift`, `lunge`, `burst`, `sound` and `buzz`. They are explained in [src/types.ts](src/types.ts), and [src/recipes.ts](src/recipes.ts) has the built-in ones to copy from. A mistake throws right there, not on the first click.

### Options

| Option | Default | |
|---|---|---|
| `weight` | the preset's own | `light`, `medium` or `heavy` |
| `power` | `1` | 0 to 2, scales everything together |
| `sound` | `false` | synthesised with Web Audio |
| `particles` | `true` | |
| `haptics` | `true` | where the browser can vibrate |
| `colors` | taken from the button | array of CSS colours |
| `combo` | `false` | quick repeats climb |
| `stage` | none | an element or selector that shakes too, and whose running animations freeze during the hit-stop |

`configure({ power, sound, haptics, particles, volume, reducedMotion })` changes the defaults for the whole page. `mute()` silences everything, even buttons that ask for sound, and `mute(false)` undoes it. Remembering the choice between visits is up to your app.

## What it is careful about ✅

- **Your click handler is never delayed.** The hit-stop is visual only.
- **Keyboard and assistive tech.** It listens for `click`, so Enter and Space work. It never moves focus or cancels an event, except on `hold` buttons, whose clicks it takes over. Disabled and `aria-disabled` buttons stay still.
- **Reduced motion.** With `prefers-reduced-motion`, nothing moves and nothing vibrates. The button dims briefly instead, fewer than three times a second. A held button still fills up, without shivering. No option overrides the system setting.
- **Sound is off until you turn it on.**
- **Nothing left behind.** Movement is added on top of the element's own transform and disappears afterwards. The particle canvas ignores the pointer and is removed after each burst.

## Browser support 🌐

It uses the Web Animations API with additive transforms, Canvas 2D, Web Audio and the Vibration API. If one is missing, that part is skipped and the click still works.

**Vibration does not work on iPhone.** Safari has no Vibration API, and the workaround that some libraries used stopped working for scripted calls in iOS 26.5. iPhones get everything else.

## Questions 🤔

### ❓ npm says it refuses GitHub packages

Add `--allow-git=root`, as in [Install](#install-). npm 12 needs it, older versions ignore it.

### ❓ My iPhone doesn't vibrate

Safari has no way for a page to do that. Everything else works there.

### ❓ When should I not use it?

- You need full-screen confetti: [canvas-confetti](https://github.com/catdad/canvas-confetti) does that well.
- The button leaves the page at once. The page is gone before the effect can finish.
- Every button on the page would use it. If everything thumps, nothing does.

## Development 🛠️

```sh
npm install
npm test
```

The tests run in jsdom with stand-ins for animation, canvas, audio and vibration. They check the logic and the numbers, not how it looks or sounds. The pictures above come from headless Chromium 158 on Linux. The hold and combo effects have not been tried by a person in a real browser yet.

## Credits and license 📝

All code, particle shapes and sounds are original. The playground page loads Dela Gothic One and Noto Sans TC from Google Fonts, both under the SIL Open Font License 1.1. The package itself uses no fonts.

MIT, see [LICENSE](LICENSE).
