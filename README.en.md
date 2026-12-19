![Sayfig](brand/assets/cover.svg)

# Sayfig 说画

**Watch an answer take shape.**　[中文](README.md) · [API guide in Chinese](docs/API.zh-CN.md) · [Contributing](CONTRIBUTING.md)

Sayfig turns streaming JSON into an editable interface. A browser can draw the first part of a response while the model is still generating the rest. On the next turn, update one block by ID or switch a chart without resending its data.

## A week on one trail

![Seven daily rides form a winding trail of 126 dots, one per kilometre](docs/stream.gif)

Monday starts with 12 blue dots. Tuesday adds 18 red ones. By Sunday the trail stretches to 126 kilometres. Each dot represents one kilometre along an illustrative route.

Open [the interactive introduction](demo/sayfig.html) from the downloaded source. Change Saturday from 28 to 32 kilometres and watch the trail extend without moving the first five days. Switch to the flower view at any time to see the same data as petals. The [custom component](demo/art/studio.mjs) uses a local SSE simulation and needs no API key.

The core ships with 23 components, four layouts and five themes. Try [the editing demo](demo/offline.html) to change a chart or undo an edit.

## Run locally

Use Node.js 22 in the repository root.

```sh
npm ci
npm run demo
```

Open `demo/sayfig.html` in your browser. For use in another project, run `npm pack`, then run `npm install /path/to/sayfig-0.4.0.tgz` in your app. This build has not been published to public npm.

Add `<gen-board></gen-board>` to your page and run this in a browser module with a bundler.

```js
import 'sayfig/element'

const board = document.querySelector('gen-board')
const stream = board.begin()
stream.write('{"blocks":[{"id":"ride","type":"text","text":"Saturday')
stream.flush()
await new Promise(resolve => setTimeout(resolve, 800))
stream.write(' was a 28 km ride."}]}')
stream.finish()
```

Import `consumeSSE` from `sayfig` and call `consumeSSE(response, board.begin())` with your own backend. The application owns credentials, calculations and storage. The browser component previews content and validates the final page. The ride demo buffers each record until the closing brace so a partial number never becomes a distance.

The TypeScript package has no third-party runtime dependencies. Run `npm test` with local Chrome or Chromium. The project is preparing for a public release. A project license has yet to be selected.
