![Sayfig 说画](brand/assets/cover.svg)

# Watch an answer take shape

**Sayfig is a streaming visualization library for AI assistants.** Draw charts, timelines and custom graphics while the model responds. On the next turn, change the data or switch charts in place while keeping the rest of the page intact.

[Download source and offline demos](https://github.com/9963KK/sayfig/archive/refs/heads/main.zip) · [Quick start](#quick-start) · [API guide in Chinese](docs/API.zh-CN.md) · [中文](README.md)

![Seven daily rides form a winding trail of 126 dots, one per kilometre](docs/stream.gif)

**A week on one trail**　Each daily record adds a stretch of coloured dots, one per kilometre. Change Saturday’s ride from 28 to 32 kilometres and four more dots appear. The first five days stay in place. The same seven rides can also become seven flowers, one petal per kilometre. [See how both views are drawn](demo/art/garden.mjs).

## Answer a follow-up on the same chart

A product team asks how many new users each channel brought in. A bar chart makes the counts easy to compare. When someone asks “What share came from each channel?”, the model only needs to change the chart type. The doughnut chart reuses all four names and counts.

<picture>
  <source media="(max-width: 620px)" srcset="docs/channels-mobile.png">
  <img src="docs/channels.png" alt="Sample data shown as bars and a doughnut chart. Of 1,200 users, search brought in 480 (40%), referrals 300 (25%), ads 240 (20%) and direct visits 180 (15%).">
</picture>

- **Build an analytics assistant.** Switch charts, edit a title or undo an edit. If a streamed update fails, the canvas restores the last committed view.
- **Prepare a project update.** Put milestones on a timeline and compare options in a table. Switch to slides for a meeting without another model call.
- **Design your own visuals.** Start with 23 built-in components or [register a custom component](demo/art/studio.mjs) to decide how each record appears.

## Quick start

**Try the demos.** [Download the ZIP](https://github.com/9963KK/sayfig/archive/refs/heads/main.zip), unzip it and open either file in your browser. Both use local sample data with Chinese labels. No installation or API key is required.

| File | Try this |
| --- | --- |
| [demo/sayfig.html](demo/sayfig.html) | Play the ride data and switch to the flower view midweek. Watch the same records turn into petals. |
| [demo/offline.html](demo/offline.html) | Switch to bars, filter to the weekend, then undo once. The full week returns and the bars stay. |

**Add Sayfig to your app.** Your app fetches data, runs calculations and calls the model. Sayfig renders the model’s structured output in the browser and updates the view as new data arrives.

Version 0.4.0 is available from source and has yet to be published to the public npm registry. Use Node.js 22. Run `npm ci` and `npm pack` in the repository root, then run `npm install /path/to/sayfig-0.4.0.tgz` in your app.

Place `<gen-board></gen-board>` on the page. To reproduce the channel comparison, start with the counts.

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

<details>
<summary>Stream new records into a line chart</summary>

Run this on the same page. Monday and Tuesday appear first. After 800 milliseconds, the line extends to Wednesday.

```js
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
