![Sayfig 说画](brand/assets/cover.svg)

# Watch an answer take shape

**Sayfig is a real-time visualization library for AI conversations.** We explore how artistic composition can make an answer both beautiful and easier to read while the model is still writing it.

[Try Sayfig](https://9963kk.github.io/sayfig/) · [Features (中文)](https://9963kk.github.io/sayfig/features/) · [Text list (中文)](docs/FEATURES.zh-CN.md) · [Download source and offline demos](https://github.com/9963KK/sayfig/archive/refs/heads/main.zip) · [Quick start](#quick-start) · [API guide in Chinese](docs/API.zh-CN.md) · [中文](README.md)

In the [live chat](https://9963kk.github.io/sayfig/), try “Draw a bouquet from my daily reading totals” and paste your numbers. Ask for a mosaic next. The demo uses DeepSeek V4.1 Flash and allows up to 10 requests per IP and 100 sitewide each day. Chats are stored in the browser. The model receives your question, attachment text and recent context.

## One week of cycling, three ways to see it

Should seven rides look like a trail, a bouquet or an abstract painting? It depends on the question. Watch the same daily records arrive in all three views.

<picture>
  <source media="(max-width: 620px)" srcset="docs/compositions-mobile.gif">
  <img src="docs/compositions.gif" alt="Seven daily records draw a dotted trail, grow seven flowers and divide an abstract painting into areas. Correcting Saturday updates all three views.">
</picture>

| What do you want to know? | Composition | How to read it |
| --- | --- | --- |
| How far did I ride? | [Cartography](docs/stream.gif) | Each kilometre adds one dot along an illustrative route. Follow the trail to see 126 km accumulate. |
| Which day was the longest? | [Botanical illustration](demo/art/garden.mjs) | Each day grows one flower, each kilometre one petal. Saturday's 28-petal flower is the largest. |
| How much did I ride on the weekend? | [Geometric abstraction](demo/art/mosaic.mjs) | Area represents distance. The two red fields cover 38.9% of the composition, or 49 of 126 km. |

At the end, Saturday changes from 28 to 32 km. The trail gains four dots, one flower grows four new petals, and the weekend expands to 40.8% of the painting. The same edit means something different in each view.

## Design for the question

The bouquet makes the longest ride easy to spot. But telling Thursday’s 23 kilometres from Sunday’s 21 by counting petals would be slow. Each flower carries its distance at the centre so readers can see the pattern first and check the exact number second.

Choose from 23 built-in components or [register your own drawing rules](demo/art/studio.mjs). You decide how a record becomes a mark. Sayfig draws it as the data arrives, keeps the data when you switch views and applies corrections on the next turn.

## Quick start

**Try the demos.** [Download the ZIP](https://github.com/9963KK/sayfig/archive/refs/heads/main.zip), unzip it and open any of the files below in your browser. They use local sample data with Chinese labels. No installation or API key is required.

| File | Try this |
| --- | --- |
| [demo/features.html](demo/features.html) | Search for “占比” to compare the geometric composition with a donut chart. Each built-in component has a preview and sample JSON. |
| [demo/sayfig.html](demo/sayfig.html) | Select “一起看” to see all three views, then press “重播” to replay the week. Change Saturday’s distance after playback. |
| [demo/offline.html](demo/offline.html) | Switch to bars, filter to the weekend, then undo once. The full week returns and the bars stay. |

**Add Sayfig to your app.** Your app fetches data, runs calculations and calls the model. Sayfig renders the model’s structured output in the browser and updates the view as new data arrives.

Version 0.4.0 is available from source and has yet to be published to the public npm registry. Use Node.js 22. Run `npm ci` and `npm pack` in the repository root, then run `npm install /path/to/sayfig-0.4.0.tgz` in your app.

In a front-end project that supports ES modules, place `<gen-board></gen-board>` on the page and import `sayfig/element`. For a working example of the three compositions, see [the stream receiver and view switcher](demo/art/studio.mjs).

<details>
<summary>Use a built-in chart to compare channel counts and shares</summary>

The same four channel counts can be drawn as bars or as a doughnut chart. Change the chart type without sending the records again.

<picture>
  <source media="(max-width: 620px)" srcset="docs/channels-mobile.png">
  <img src="docs/channels.png" alt="Sample data shown as bars and a doughnut chart. Of 1,200 users, search brought in 480 (40%), referrals 300 (25%), ads 240 (20%) and direct visits 180 (15%).">
</picture>

```js
import 'sayfig/element'

const board = document.querySelector('gen-board')
const items = [
  { label: 'Search', value: 480 },
  { label: 'Referrals', value: 300 },
  { label: 'Ads', value: 240 },
  { label: 'Direct', value: 180 }
]

board.update({
  blocks: [{ id: 'sources', type: 'chart', unit: 'users', items }]
}, { final: true })
```

For the follow-up, switch to percentages on the same board.

```js
board.patch({ id: 'sources', path: '/type', value: 'donut' })
```

</details>

<details>
<summary>Stream new records into a line chart</summary>

Run this on the same page. Monday and Tuesday appear first. After 800 milliseconds, the line extends to Wednesday.

```js
import 'sayfig/element'

const board = document.querySelector('gen-board')
const stream = board.begin()
stream.write('{"blocks":[{"id":"ride","type":"trend","unit":"km","items":[')
stream.write('{"label":"Mon","value":12},{"label":"Tue","value":18}')
stream.flush()
await new Promise(resolve => setTimeout(resolve, 800))
stream.write(',{"label":"Wed","value":9}]}]}')
stream.finish()
```

Keep credentials on your server and forward the model response to the browser. Import `consumeSSE` from `sayfig` and call `await consumeSSE(response, board.begin())`. [See the integration example and event formats](docs/API.zh-CN.md#连接-sse-接口).

</details>

## Technology stack

- **TypeScript, Web Components, HTML and SVG** — Embed the canvas with `<gen-board>`. The package has no third-party runtime dependencies.
- **JSON and SSE** — Update the view as chunks arrive. The ride demo buffers each record so the first digit of 28 never appears as a two-kilometre ride.
- **esbuild and Playwright** — Run `npm run demo` to build the standalone demos. Run `npm test` with Chrome or Chromium installed.

A project license has yet to be selected. [Contributing](CONTRIBUTING.md) · [Brand assets](brand/README.md)
