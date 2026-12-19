![Sayfig 说画](brand/assets/cover.svg)

# Sayfig 说画

**Watch an answer take shape.**　[中文](README.md) · [API guide in Chinese](docs/API.zh-CN.md) · [Contributing](CONTRIBUTING.md) · [Brand assets](brand/README.md)

Ask the AI assistant in a fitness app, “How far did I ride this week?” Sayfig draws a trail as the answer comes in.

Monday’s 12 kilometres appear as 12 blue dots. Tuesday adds 18 red ones. By Sunday, a trail of 126 dots tells the story of the week.

![Seven daily rides form a winding trail of 126 dots, one per kilometre](docs/stream.gif)

“Can you change Saturday’s ride from 28 to 32 kilometres?”

Four more dots appear on Saturday’s stretch. Sunday starts a little farther along, and the total goes from 126 to 130 kilometres. The first five days stay in place.

**Sayfig gives your AI assistant a canvas that changes as you chat.** Readers can see the first part of a visual while the assistant is still answering. A follow-up can correct a value, add information or change how the same data is drawn.

## Where else can you use it?

| App | First question | Follow-up |
| --- | --- | --- |
| Expense tracker | “Where did my money go this month?” Show each category’s share in a doughnut chart. | “How much did I spend on each?” Switch to bars labelled with the amounts. |
| Commute planner | “Should I take the train or a taxi?” Compare time, cost and walking distance in a table. | “What about cycling?” Add a third column alongside the first two. |
| Project retrospective | “How did we ship this release?” Put design, development, testing and launch on a timeline. | “We shipped a day early.” Update the launch date and leave the other milestones in place. |

Present the same content as a document, dashboard, magazine spread or slide deck. Sayfig includes 23 components and lets you design your own. For example, the same seven rides can bloom into seven flowers, one petal per kilometre.

## Try it

[Download the source](https://github.com/9963KK/sayfig/archive/refs/heads/main.zip), unzip it and open either file in your browser. Both demos run on local sample data without an API key.

- [A week on one trail](demo/sayfig.html) — Start playback and switch to the flower view midweek. Once all seven days arrive, change Saturday from 28 to 32 kilometres. The trail illustrates distance and does not trace a GPS route.
- [Editing demo](demo/offline.html) — Switch from a line chart to bars, then filter to the weekend. Undo once to bring back the full week while keeping the bars.

## Add Sayfig to your app

Your app fetches data, calculates results and calls the model. Sayfig draws the model’s structured responses and updates the canvas on later turns.

Version 0.4.0 is available from source and has yet to be published to the public npm registry. Use Node.js 22 and run these commands in the repository root.

```sh
npm ci
npm run demo
npm pack
```

Run `npm install /path/to/sayfig-0.4.0.tgz` in your app. Place `<gen-board></gen-board>` on the page and run this code in a browser module with a bundler. The line starts with Monday and Tuesday, then extends as Wednesday’s distance arrives.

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

To show the same distances as bars on the next turn, change just the chart type.

```js
board.patch({ id: 'ride', path: '/type', value: 'columns' })
```

Keep credentials on your server and forward the model response to the browser. Import `consumeSSE` from `sayfig` and call `await consumeSSE(response, board.begin())`. [See the integration example](docs/API.zh-CN.md#连接-sse-接口).

## Technology stack

- **TypeScript and Web Components** — Embed the canvas with `<gen-board>`. The package has no third-party runtime dependencies.
- **JSON and SSE** — Apply incremental updates and restore the last committed view if the stream fails. The ride demo waits for each complete record so the first digit of 28 never appears as a two-kilometre ride.
- **HTML and SVG** — Built-in components support five themes. The [ride demo](demo/art/studio.mjs) uses `registerComponent()` to draw the trail and flowers.
- **esbuild and Playwright** — Build standalone demos and run the browser tests with `npm test` and a local installation of Chrome or Chromium.

A project license has yet to be selected. See the [contributing guide](CONTRIBUTING.md) for development plans and test instructions.
