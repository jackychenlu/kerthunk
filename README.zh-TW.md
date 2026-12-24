# kerthunk

一行程式，讓普通的網頁按鈕按起來有份量。

[English](README.md)

```js
import { kerthunk } from 'kerthunk'

kerthunk('#delete', 'delete')
```

遊戲按鈕按起來紮實，是因為好幾件小事在同一瞬間發生：短暫停頓、壓扁、晃動、幾顆粒子、一個聲音、一下震動。kerthunk 把這些配好時間，用在一般的 HTML 按鈕上。零依賴，也不附任何音檔或圖檔。

## 安裝

沒有發佈到 npm，請從 GitHub 安裝：

```sh
npm install --allow-git=root github:jackychenlu/kerthunk
```

npm 12 沒加這個參數會拒絕 GitHub 套件，舊版會略過它。它可能還會警告有安裝腳本被擋下，沒關係，套件裝進來時已經建置好了。

不用打包工具的話，在這個 repo 的副本裡執行 `npm install`，拿 `dist/kerthunk.min.js` 放進 `<script>`，就有全域的 `Kerthunk`。`site/dist/index.html` 是試玩頁，可以試每個設定再複製程式碼。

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

### 按住才算數

用在很難復原的動作。按住時按鈕會慢慢填滿、越抖越厲害，滿了才重重落下：

```js
import { hold } from 'kerthunk'

hold('#wipe', 'delete', {
  ms: 900,
  onHold: () => wipe(),
  onTap: () => confirmDialog.showModal(),
})
```

太早放開、滑出按鈕或失去焦點都會取消。Enter 和空白鍵也能按住。按太短，或螢幕報讀器、輔助開關沒辦法按住而直接點擊時，會執行 `onTap`，請在那裡給他們另一種確認方式。

寫在 HTML 的話，加上 `data-kerthunk-hold="900"`，再聽 `kerthunk:hold` 事件。這種按鈕的一般點擊會被攔下，不會誤觸。

### 連擊

加上 `combo: true`（或 `data-kerthunk-combo`），連按會一路往上：和上一下相隔不到一秒，聲音就高一階、力道也重一點，最多八階。

```js
kerthunk('.coin', 'collect', { combo: true, sound: true })
```

### 自訂預設效果

從內建的改起，名稱到處都能用，`data-kerthunk` 也行。

```js
import { definePreset } from 'kerthunk'

definePreset('launch', { from: 'send', weight: 'heavy', lunge: 6 })
```

可以改 `weight`、`squash`、`shake`、`lift`、`lunge`、`burst`、`sound`、`buzz`，說明在 [src/types.ts](src/types.ts)，內建的寫法在 [src/recipes.ts](src/recipes.ts)。寫錯會當場報錯，不會等到第一次點擊。

### 選項

| 選項 | 預設值 | 說明 |
|---|---|---|
| `weight` | 依預設效果 | `light`、`medium`、`heavy` |
| `power` | `1` | 0 到 2，所有效果一起放大或縮小 |
| `sound` | `false` | 用 Web Audio 即時合成 |
| `particles` | `true` | 粒子 |
| `haptics` | `true` | 瀏覽器支援時才會震動 |
| `colors` | 取自按鈕 | CSS 顏色陣列 |
| `combo` | `false` | 連按時一路往上 |
| `stage` | 無 | 跟著一起晃的元素，裡面正在跑的動畫會在停頓時一起凍結 |

`configure({ power, sound, haptics, particles, volume, reducedMotion })` 改整頁的預設值。`mute()` 關掉所有聲音，連指定要出聲的按鈕也算；`mute(false)` 恢復。要不要記住使用者的選擇，由你的網站決定。

## 它小心處理的事

- **不會延遲你的點擊程式。** 停頓只是畫面上的。
- **鍵盤與輔助工具。** 它聽的是 `click`，所以 Enter 和空白鍵都有效。不會移動焦點，也不會攔截事件；只有 `hold` 按鈕的點擊由它接手。停用的按鈕不會動。
- **減少動態。** 系統開了這個設定時，不移動也不震動，按鈕只會短暫變淡，每秒不到三次。按住的按鈕還是會填滿，但不會抖。沒有選項可以蓋過系統設定。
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

測試在 jsdom 裡執行，動畫、畫布、聲音和震動都是替身，只檢查邏輯和數值，不檢查看起來或聽起來如何。按住和連擊的效果還沒有人在真的瀏覽器裡試過。

## 來源

程式、粒子形狀和聲音都是原創。試玩頁從 Google Fonts 載入 Dela Gothic One 和 Noto Sans TC，兩者都採 SIL Open Font License 1.1。套件本身不使用字型。

MIT
