# kerthunk

一行程式，讓普通的網頁按鈕按起來有份量。

[English](README.md)

```js
import { kerthunk } from 'kerthunk'

kerthunk('#delete', 'delete')
```

遊戲按鈕按起來紮實，是因為好幾件小事在同一瞬間發生：短暫停頓、壓扁、晃動、幾顆粒子、一個聲音、一下震動。kerthunk 把這些配好時間，用在一般的 HTML 按鈕上。零依賴，也不附任何音檔或圖檔。

```sh
npm install kerthunk
```

想試玩，請下載這個 repo，執行 `npm install && npm run build`，再打開 `site/dist/index.html`。

## 預設效果與輕重

| 預設 | 適合 | 輕重 |
|---|---|---|
| `tap` | 一般按鈕 | 輕 |
| `toggle` | 開關、勾選 | 輕 |
| `collect` | 按讚、收藏、加入購物車 | 輕 |
| `send` | 送出、發文、分享 | 中 |
| `success` | 已儲存、付款完成 | 中 |
| `error` | 被拒絕、格式不對 | 中 |
| `delete` | 刪除、清空 | 重 |
| `levelup` | 升級、解鎖、達標 | 重 |

輕重可以改：

```js
kerthunk('.row-delete', 'delete', { weight: 'light', power: 0.8 })
```

## 用法

**點擊時觸發。** 傳選擇器的話，之後才加進頁面的按鈕也算。回傳的函式可以取消。

```js
const off = kerthunk('.buy', 'send')
```

**寫在 HTML 裡。**

```html
<button data-kerthunk="send">送出</button>
<script type="module">
  import { auto } from 'kerthunk'
  auto()
</script>
```

**自己決定時機**，例如伺服器回應後：

```js
import { hit } from 'kerthunk'

const saved = await save()
hit(button, saved ? 'success' : 'error')
```

`hit` 會回傳 `{ finished, cancel }`，可以等效果結束再移除元素：

```js
await hit(row, 'delete').finished
row.remove()
```

### 選項

| 選項 | 預設值 | 說明 |
|---|---|---|
| `weight` | 依預設效果 | `light`、`medium`、`heavy` |
| `power` | `1` | 0 到 2，所有效果一起放大或縮小 |
| `sound` | `false` | 用 Web Audio 即時合成 |
| `particles` | `true` | 粒子 |
| `haptics` | `true` | 瀏覽器支援時才會震動 |
| `colors` | 取自按鈕 | CSS 顏色陣列 |
| `stage` | 無 | 跟著一起晃的元素，裡面正在跑的動畫會在停頓時一起凍結 |

`configure({ power, sound, haptics, particles, volume, reducedMotion })` 改整頁的預設值。`mute()` 關掉所有聲音，連指定要出聲的按鈕也算；`mute(false)` 恢復。要不要記住使用者的選擇，由你的網站決定。

## 它小心處理的事

- **不會延遲你的點擊程式。** 停頓只是畫面上的。
- **鍵盤與輔助工具。** 它聽的是 `click`，所以 Enter 和空白鍵都有效。不會移動焦點，也不會攔截事件。停用的按鈕不會動。
- **減少動態。** 系統開了這個設定時，不移動也不震動，按鈕只會短暫變淡，每秒不到三次。沒有選項可以蓋過系統設定。
- **聲音預設是關的。**
- **不留痕跡。** 動作疊加在元素原本的 transform 上，結束就消失。粒子畫布不會擋住滑鼠，每次播完就移除。

## 瀏覽器支援

使用 Web Animations API（疊加 transform）、Canvas 2D、Web Audio 和 Vibration API。缺少哪一項就略過那一項，點擊照常運作。

**iPhone 不會震動。** Safari 沒有 Vibration API，有些套件用的替代做法，從 iOS 26.5 起也不能再由程式觸發。其他效果不受影響。

## 開發

```sh
npm install
npm test
```

測試在 jsdom 裡執行，動畫、畫布、聲音和震動都是替身，只檢查邏輯和數值，不檢查看起來或聽起來如何。

## 來源

程式、粒子形狀和聲音都是原創。試玩頁從 Google Fonts 載入 Dela Gothic One 和 Noto Sans TC，兩者都採 SIL Open Font License 1.1。套件本身不使用字型。

MIT
