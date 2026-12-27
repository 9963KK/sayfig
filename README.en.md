<p align="center">
  <img src="brand/assets/cover.svg" width="360" alt="Sayfig 说画">
</p>

<p align="center">
  <a href="https://9963kk.github.io/sayfig/">Try Sayfig</a> ·
  <a href="https://9963kk.github.io/sayfig/features/">Features (中文)</a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="docs/API.zh-CN.md">API guide (中文)</a> ·
  <a href="README.md">中文</a>
</p>

**Clear at a glance. Worth a second look.**

In Sayfig, a picture takes shape as the AI answers. Drawing on painting and editorial design, we explore how the right composition can bring out both the meaning and the beauty in the information itself.

## Which features appear on exactly two platforms?

Count the filled petals. Export, annotation and offline reading each have two. To see which platforms list Export, follow its thread across the columns. Both the web and desktop columns have a knot.

[![The same three feature lists, grouped by membership on the left and woven into a matrix on the right.](docs/group-guide.png)](https://9963kk.github.io/sayfig/features/#read-groups/exactly-seals-forms)

[Add Export to the mobile list](https://9963kk.github.io/sayfig/features/#read-groups/exactly-seals-forms). Its flower gains a petal and the matrix gains one knot. Export drops out of “exactly two” but still qualifies for [“at least two”](https://9963kk.github.io/sayfig/features/#read-groups/exactly-seals-pair).

[Compare any two lists](https://9963kk.github.io/sayfig/features/#read-groups/pairdifference-weave-i12-forms) · [Explore containment](https://9963kk.github.io/sayfig/features/#read-groups/check-containment-nest-forms) · [Use `compareGroups` and `groupBlock`](docs/API.zh-CN.md#多组清单)

## Which channel did better?

Channel A brought in 1,000 visitors and 60 buyers. B brought in 200 visitors and 20 buyers. Read the [facing scales](https://9963kk.github.io/sayfig/features/#read-rates/countrate-spread-forms) from the middle out. A has more buyers on the left. B has the higher conversion rate on the right, 10% against 6%.

Change B’s visitor count to 400. Both bars on the left stay still. B’s rate halves to 5%, so A now has the longer bar on the right. [Switch questions](https://9963kk.github.io/sayfig/features/#read-rates/count-spread-pair) or [compare two compositions](https://9963kk.github.io/sayfig/features/#read-rates/countrate-spread-forms). Applications can use the same calculation with `compareRates` and build a chart with [`rateBlock`](docs/API.zh-CN.md#人数和比例).

## The invitation says Friday. The poster says Saturday.

The website says Friday, too. Does that settle it? [Line up the statements or group them by date](https://9963kk.github.io/sayfig/features/#read-sources/agreement-register-forms). Select the poster to see its wording. Apply the sample edit to add an explicit correction from the poster. Saturday stays visible, linked to the statement that replaced it. The same comparison is available through [`compareSources` and `sourceBlock`](docs/API.zh-CN.md#核对来源与更正).

## If we bring a projector, which venue still needs a call?

A screening needs a projector and a whiteboard. Venue A has no projector and hasn’t confirmed the whiteboard. B has both. C has a projector and no whiteboard.

[![Only the door to venue B is open. In the matrix below, the whiteboard column shows a question mark for A, a check for B and a dash for C.](docs/reading-guide.png)](https://9963kk.github.io/sayfig/features/#read-options/check-gaps-doors-forms)

The doors tell you which venue is ready. The matrix lets you scan the whiteboard column and see who to call. A missing detail at A calls for a different decision from a confirmed absence at C.

[Compare the two drawings](https://9963kk.github.io/sayfig/features/#read-options/check-gaps-doors-forms) · [Three meetings overlap. Which two share a room?](https://9963kk.github.io/sayfig/features/#read-schedule/meeting-venue-overprint-pair) · [Drawing from source material (中文)](docs/READING.zh-CN.md)

## Which features appear only in the new list?

[![Sync and collaboration sit under the blue arch on the right. In the other drawing, they each have one leaf on the right.](docs/list-guide.png)](https://9963kk.github.io/sayfig/features/#read-lists/difference-arches-forms)

Try the [two drawings side by side](https://9963kk.github.io/sayfig/features/#read-lists/difference-arches-forms). Choose **在图上试** to add Export (导出) to the new list. It moves into the overlap between the two arches and gains a second leaf. Each mark traces back to a name in the source. A missing name alone tells us nothing about whether a feature was discontinued.

[Design questions and test results (中文)](docs/EXPERIMENTS.zh-CN.md) · [Try the reading study (中文)](https://9963kk.github.io/sayfig/features/#evaluation/lists)

### Does a drawing help?

[Try thirteen reading tasks (中文)](https://9963kk.github.io/sayfig/features/#evaluation/options). Make decisions from the original text and two alternative drawings. Then choose which composition you prefer on fresh material. You can check each decision against the source and see separate records of reading time and visual preference. [How the comparison works (中文)](docs/EVALUATION.zh-CN.md)

## One magazine, three ways to read it

Where does a rejected draft go next? Which desk handles illustrations? Who works directly with the editor? Trace a return path, find the parent branch or follow a direct link.

[![A manuscript goes back for review, photography and illustration share a desk, and the editor works with three people.](docs/structure-guide.png)](https://9963kk.github.io/sayfig/features/#map-flow)

[Follow the draft](https://9963kk.github.io/sayfig/features/#map-flow) · [Move a branch](https://9963kk.github.io/sayfig/features/#map-tree) · [Trace a collaboration](https://9963kk.github.io/sayfig/features/#map-network)

Nodes and links appear as the model sends them. Trace an existing path, edit a connection locally or export a PNG. The [integration guide](docs/STRUCTURE.zh-CN.md) includes examples of streaming diagrams and keeping the original answer intact.

## Ads drove 60% of signups. Did they also bring in the most paying users?

A user asks your analytics assistant, “Where did these signups come from?” Then they narrow the question to people who paid within 30 days.

<picture>
  <source media="(max-width: 620px)" srcset="docs/channels-en-small.gif">
  <img src="docs/channels-en.gif" alt="Illustrative data streams into two bar charts, then becomes two geometric compositions. Ads, search and invites account for 600, 300 and 100 signups. Of those users, 10, 14 and 26 paid within 30 days.">
</picture>

**Invites brought in the most paying users.** The yellow area grows from **10% of signups** (100 of 1,000) to **52% of paying users** (26 of 50).

Bar lengths make it easy to compare counts. To see how the mix of channels changes, we borrowed an idea from geometric abstraction. Both compositions use the same frame and each channel keeps its color. Follow the yellow of friend invites from one picture to the next. What starts as a small corner fills just over half the canvas.

[Try it in the chat](https://9963kk.github.io/sayfig/) with this sample prompt or substitute your own numbers.

> Ads, search and invites brought in 600, 300 and 100 signups respectively. Within 30 days, 10, 14 and 26 of those users paid. Compare signups and paying users in two geometric mosaics. Keep the channel order the same. Which channel brought in the most paying users?

## Can you find the busiest day without reading a number?

[See one week of book sales drawn six ways](https://9963kk.github.io/sayfig/features/#composition/books-overview-blind). Look at the height of the flower centres, the areas of the tiles and the number of rings. Reveal the values, change one day, then switch to daily differences. Strips grow up or down from a shared zero. The first day drops out because it has no predecessor.

[Which month did best?](https://9963kk.github.io/sayfig/features/#period-comparison/coffee-blind) Read coffee sales along the ridge, monthly gains in the woven bands and growth rates in the dots. Reveal the numbers, then give two months the same starting point to see why their rankings change.

The [design notes](docs/COMPOSITION.zh-CN.md) explain what each mark encodes. Run `node examples/compositions.mjs` after building to check how each drawing responds to a change in values or in the highlighted day.

## What else can you build?

| What the user asks | What Sayfig does |
| --- | --- |
| “Show me the trend while the rest of the data loads.” | Extends a line as records arrive. If the stream breaks, the board can return to the last committed view. |
| “Show me what happens when an order is out of stock or refunded.” | Lays out the nodes and edges supplied by the model, including branches and loops. |
| “I need to present this analysis at a meeting.” | Turns the same content into a document, dashboard, magazine spread or slide deck without fetching the data again. |
| “Turn six months of reading into a bouquet.” | A custom renderer draws one flower per month. Size encodes reading volume, with the exact page count underneath. |

[Explore 24 built-in components](docs/FEATURES.zh-CN.md) · [Preview layouts and themes](https://9963kk.github.io/sayfig/features/) · [See how the flowers and mosaics are drawn](src/chat/graphics.mjs)

## How much, how many more, or how fast?

June has the highest sales. April has the largest increase in units. February has the highest growth rate. [Change the March figure](https://9963kk.github.io/sayfig/features/#understand) to see which of those answers changes. Continue through the feature list to see the same records as art, watch them arrive one at a time, and check each calculation against two original observations.

In [chat](https://9963kk.github.io/sayfig/), open the feature list to try a composition on the latest eligible time series. You can apply a style to the chart, save a correction as a separate turn, and undo the last local turn. For a Chinese follow-up such as “把三月改成 168 个”, `planFollowUp` works from the raw records and returns a new snapshot without making a model request.

Pass `context: {question, blockId: 'sales'}` to `mountMessage` with a series marked `measure: 'value'`. Call `message.setMetric('delta')` or `message.setMetric('growthRate')` to recalculate locally. Keep `message.snapshot` for edits and history. Read the projected series from `message.plan.spec`. In Node.js, use `calculateMetric(data, metric)` to calculate on a complete series without a browser or model request.

## Embed a chart in your chat

Mount one instance in each assistant message. Readers can switch chart types, choose an art style, and save the displayed chart as a PNG. Your application owns the conversation, credentials, and model connection.

```js
import { mountMessage } from 'sayfig/chat'

const message = mountMessage(document.querySelector('#answer'), { style: 'botanic' })
message.render({ blocks: [{
  id: 'books', type: 'columns', unit: 'pages',
  items: [{label: 'Mon', value: 12}, {label: 'Tue', value: 18}]
}] })
const attachment = await message.toPNG({ block: 'books' })
```

Pass a streaming response to `message.consume(response)` or feed individual JSON fragments into `message.begin()`. Call `message.destroy()` on unmount.

Default colors follow the operating system. If your page is always light or always dark, also pass `scheme: 'light'` or `scheme: 'dark'`.

[Live example](https://9963kk.github.io/sayfig/embed/) · [HTML](examples/embed.html) · [React](examples/SayfigMessage.jsx) · [Vue](examples/SayfigMessage.vue) · [Bot image export](examples/render-png.mjs)

## How do follow-ups work?

Your app calls the model, retrieves data and computes metrics. Sayfig takes structured output and renders it in the browser.

The animation uses local sample data. Once the signup chart is on screen, keep it and append the paying users by channel. Here, `paid` is an array of labeled counts.

```js
board.update({
  mode: 'update',
  blocks: [
    { keep: 0 },
    { id: 'paid', type: 'chart', items: paid }
  ]
}, { final: true })
```

To show shares, switch both bar charts to mosaics in one update. All six counts stay on the board.

```js
board.patch(
  { id: 'signups', path: '/type', value: 'mosaic' },
  { id: 'paid', path: '/type', value: 'mosaic' }
)
```

The demo registers `mosaic` as a custom component. The built-in `donut` and `segments` also show shares.

<details>
<summary>Run the channel comparison without a model or API key</summary>

With Node.js 22, run `npm ci` and `npm run build` in the repository root. Save the following as `example.html` there. Run `python3 -m http.server 8000 --bind 127.0.0.1`, open the [local example](http://127.0.0.1:8000/example.html) and click the button to switch views.

```html
<!doctype html>
<meta charset="utf-8">
<button id="switch">Switch views</button>
<gen-board layout="dashboard"></gen-board>
<script type="module">
  import './dist/element.js'
  import { styleBoard } from './dist/chat/graphics.mjs'

  const board = document.querySelector('gen-board')
  styleBoard(board)
  const rows = values => ['Ads', 'Search', 'Invites'].map(
    (label, i) => ({ label, value: values[i] })
  )
  const paid = rows([10, 14, 26])
  board.update({
    blocks: [{ id: 'signups', type: 'chart', title: 'Signups', note: 'Signups',
      items: rows([600, 300, 100]) }]
  }, { final: true })

  board.update({
    mode: 'update',
    blocks: [{ keep: 0 }, { id: 'paid', type: 'chart',
      title: 'Paid within 30 days', note: 'Paid within 30 days', items: paid }]
  }, { final: true })

  document.querySelector('#switch').onclick = () => {
    const value = board.snapshot.blocks[0].type === 'chart' ? 'mosaic' : 'chart'
    board.patch({ id: 'signups', path: '/type', value },
                { id: 'paid', path: '/type', value })
  }
</script>
```

</details>

## Quick start

**Explore locally.** [Download the source](https://github.com/9963KK/sayfig/archive/refs/heads/main.zip), unzip it and open `demo/features.html` in a browser. Search for “donut” to preview a chart and copy its JSON. Open `demo/offline.html` to try chart switching, undo, redo and rollback.

**Integrate with an existing app.** Build release candidate 0.5.0-rc.5 from source with Node.js 22. You can also install the tarball from [Releases](https://github.com/9963KK/sayfig/releases) and skip the four commands below.

```sh
git clone https://github.com/9963KK/sayfig.git
cd sayfig
npm ci
npm pack
```

Run `npm install /path/to/sayfig-0.5.0-rc.5.tgz` in your frontend project and add `<gen-board></gen-board>` to the page. Have your server forward the model’s board JSON as a stream of events. Pass the response to this function in the browser.

```js
import 'sayfig/element'
import { consumeSSE } from 'sayfig'

const board = document.querySelector('gen-board')
export function renderAnswer(response) {
  return consumeSSE(response, board.begin())
}
```

[Event formats and a full integration](docs/API.zh-CN.md#连接-sse-接口) · [Model instructions](src/presenter-prompt.ts) · [Edits and history](docs/API.zh-CN.md#020-连续编辑)

<details>
<summary>Hosted demo limits and data handling</summary>

The demo uses DeepSeek V4.1 Flash and allows up to 10 requests per IP and 100 sitewide each day. Chats are saved in the current browser. Messages, attachment text and recent context are sent to the model. Web search is available by default in every conversation. When a lookup is needed, the search service receives the query and the answer includes links to the results. Please leave out sensitive information.

</details>

## Technology stack

TypeScript, Web Components, HTML and SVG, with JSON over SSE for streaming. The library has no third-party runtime dependencies. The project uses esbuild to bundle examples and Playwright to test browser interactions.

[Contributing](CONTRIBUTING.md) · [Brand assets](brand/README.md) · The project has yet to select a license.
