# kerthunk

One line gives an ordinary web button some weight.

[繁體中文](README.zh-TW.md)

```js
import { kerthunk } from 'kerthunk'

kerthunk('#delete', 'delete')
```

Games make a button feel solid by lining up several small things in the same instant: a short freeze, a squash, a shake, a few particles, a sound and a buzz. kerthunk does that for ordinary HTML buttons, with the timing already matched. It has no dependencies and ships no audio or image files.

```sh
npm install kerthunk
```

To try the playground, clone the repo, run `npm install && npm run build`, then open `site/dist/index.html`.

## Presets and weights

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

## Usage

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

### Options

| Option | Default | |
|---|---|---|
| `weight` | the preset's own | `light`, `medium` or `heavy` |
| `power` | `1` | 0 to 2, scales everything together |
| `sound` | `false` | synthesised with Web Audio |
| `particles` | `true` | |
| `haptics` | `true` | where the browser can vibrate |
| `colors` | taken from the button | array of CSS colours |
| `stage` | none | an element or selector that shakes too, and whose running animations freeze during the hit-stop |

`configure({ power, sound, haptics, particles, volume, reducedMotion })` changes the defaults for the whole page. `mute()` silences everything, even buttons that ask for sound, and `mute(false)` undoes it. Remembering the choice between visits is up to your app.

## What it is careful about

- **Your click handler is never delayed.** The hit-stop is visual only.
- **Keyboard and assistive tech.** It listens for `click`, so Enter and Space work. It never moves focus or cancels an event. Disabled and `aria-disabled` buttons stay still.
- **Reduced motion.** With `prefers-reduced-motion`, nothing moves and nothing vibrates. The button dims briefly instead, fewer than three times a second. No option overrides the system setting.
- **Sound is off until you turn it on.**
- **Nothing left behind.** Movement is added on top of the element's own transform and disappears afterwards. The particle canvas ignores the pointer and is removed after each burst.

## Browser support

It uses the Web Animations API with additive transforms, Canvas 2D, Web Audio and the Vibration API. If one is missing, that part is skipped and the click still works.

**Vibration does not work on iPhone.** Safari has no Vibration API, and the workaround that some libraries used stopped working for scripted calls in iOS 26.5. iPhones get everything else.

## Not a good fit when

- You need full-screen confetti: [canvas-confetti](https://github.com/catdad/canvas-confetti) does that well.
- The button leaves the page at once. The page is gone before the effect can finish.
- Every button on the page would use it. If everything thumps, nothing does.

## Development

```sh
npm install
npm test
```

The tests run in jsdom with stand-ins for animation, canvas, audio and vibration. They check the logic and the numbers, not how it looks or sounds.

## Credits

All code, particle shapes and sounds are original. The playground page loads Dela Gothic One and Noto Sans TC from Google Fonts, both under the SIL Open Font License 1.1. The package itself uses no fonts.

MIT
