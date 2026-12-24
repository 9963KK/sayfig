# 在对话里接入 Sayfig

[独立消息示例](https://9963kk.github.io/sayfig/embed/) · [完整 API](API.zh-CN.md) · [返回首页](../README.md)

例如，用户问「哪个月卖出的面包最多？」。聊天端可以沿用自己的头像、消息正文和引用列表，只把六个月的销量交给 Sayfig。每张图都能单独换图、换风格和下载。模型请求、鉴权和会话历史由原应用管理。

原文里没有数值时，可以从[多处说法、两份清单、短文、发言、日程、方位、条件和更正记录](READING.zh-CN.md)开始。将整条用户提问放进 `context.question`，配合 `previewQuestion: true`，就能先画出可以核对的部分，等模型接着写说明。若对话端已有整理好的材料，可直接传入 `reading` 区块，按原文逐条显示。

## 选一种接入方式

| 对话端能做什么 | 接入方式 | 可运行的起点 |
| --- | --- | --- |
| 网页、WebView 能运行脚本 | 加载单文件脚本，在消息容器中调用 `Sayfig.mountMessage` | [HTML 示例](../examples/embed.html) |
| React、Vue 可自定义消息组件 | 客户端挂载，一个消息 ID 对应一个组件实例 | [React](../examples/SayfigMessage.jsx) · [Vue](../examples/SayfigMessage.vue) |
| Markdown 可以扩展代码块 | 注册 `sayfig` 围栏，将 JSON 交给挂载实例 | [Markdown 接口](#markdown-和工具消息) |
| Agent 能发工具参数或结构化事件 | 识别工具名和调用 ID，按调用分别转发 JSON 片段 | [流式输出](#流式输出) |
| 机器人只允许图片附件 | 在受控的浏览器进程里生成 PNG，再交给机器人的附件上传接口 | [Node 示例](https://github.com/9963KK/sayfig/blob/main/examples/render-png.mjs) |

## 从一条消息开始

在仓库里运行 `npm ci` 和 `npm run build`。免构建网页可以直接复制 [sayfig-chat.global.js](https://9963kk.github.io/sayfig/embed/sayfig-chat.global.js)，使用 `<script src="./sayfig-chat.global.js"></script>`，通过全局变量 `Sayfig` 访问下方的 `mountMessage`。两种构建方式选一种即可。

使用打包工具时，在仓库运行 `npm pack`，在应用目录执行 `npm install /path/to/sayfig-0.5.0-rc.3.tgz`。将 `<div id="answer"></div>` 放在消息内，在浏览器里运行下面的代码。

也可以用 `npm run check:package -- --output ./verified` 生成一份安装过并通过检查的包。输出目录须为新目录，其中包括校验记录、三张多组清单图、两张渠道对比图和四张更正前后的来源核对图。完整流程见[迭代与验证](ITERATION.zh-CN.md)。

```js
import { mountMessage } from 'sayfig/chat'

const message = mountMessage(document.querySelector('#answer'), {
  style: 'abstract',
  chart: 'columns'
})
const result = message.render({
  blocks: [{
    id: 'sales',
    type: 'columns',
    unit: '个',
    items: [126, 165, 148, 192, 205, 236].map((value, i) => ({
      label: (i + 1) + '月', value
    }))
  }]
})
if (result?.warnings.length) console.warn(result.warnings)
```

`render` 接收完整画布对象，也支持 `update` 和 `patch`。要保留宿主的原生正文，只传图形块。需要让 Sayfig 一起排版时，可以把 `{type:'text',text:'六月卖出 236 个。'}` 加进 `blocks`。切换图表只影响选中的块。卸载或虚拟列表回收消息时，调用 `message.destroy()`。

图的默认颜色跟随系统深浅色。如果聊天页面不随系统切换，例如一直是白底，就在挂载时用 `scheme` 固定，否则系统为深色的读者会在白底上看到浅色的字。深色页面传 `'dark'`。页面自带深浅色切换时，切换后再改 `message.board` 的 `scheme` 属性。

```js
mountMessage(document.querySelector('#answer'), { scheme: 'light' })
```

## 从文字流里读出多组清单

如果对话 SDK 只提供逐段文字，在挂载时提供读者的问题，调用 `begin({format:'text'})`，将每次新收到的字符串直接交给 `write`。这里用三段文字模拟从 SDK 收到的三个片段。为便于观察，每段之后显式刷新。接实际数据流时默认会按动画帧合并更新。

```js
import { mountMessage } from 'sayfig/chat'

const chat = mountMessage(document.querySelector('#answer'), {
  context: { question: '哪些功能恰好出现在两端？' }
})
const reply = chat.begin({ format: 'text' })
for (const delta of [
  '网页端：搜索、同步、导出、批注、外链预览\n桌面端：搜索、',
  '同步、导出、离线阅读、快捷键\n手机端：搜索、同步、批注、',
  '离线阅读、拍照识别'
]) {
  reply.write(delta)
  reply.flush()
}
reply.finish()

const index = chat.readings.findIndex(p => p?.groups)
if (index >= 0) {
  chat.setView(index, { reading: {
    lens: 'pairDifference', include: ['网页端', '桌面端'], form: 'weave'
  } })
  const png = await chat.toPNG({ block: index })
  console.log(png.type) // image/png
}
```

这里第一段只确认网页端。直到收到换行才把桌面端纳入画面，`finish()` 会接住没有尾换行的手机端。`chat.snapshot` 保存完整文字，`chat.plan.spec` 里原文仍在，画布追加在其后。这样，查看原始回答、切换问题与下载图形可以相互独立。

- 只在问题明确、回答逐行列出完整名单时，才从文字自动生成多组画布。对话式解释、额外注释、缺失或模糊的记录会保留原文。不要把猜测补作名单。
- 如果使用 Chat Completions 的正文增量，传 `await chat.consume(response, {format:'text'})`。遇到重试用 `retry()` 清空本次片段，取消用 `cancel()`。普通文字流以 UTF-16 字符单元计，最多 6000，可通过 `maxChars` 再调低。超限会报错并恢复上次提交。没有正文或只有空白时，`finish()` 返回 `null`，保留上次提交。
- 默认的 `begin()` 和 `consume(response)` 仍接收画布 JSON。若有结构化数据，用 [`groupBlock`](API.zh-CN.md#多组清单) 构造区块并 `chat.render({blocks:[block]})`。逐步传输 JSON 时先发送 `subject`、`lens`、条件和 `expectedGroups`，再逐条发送 `items`。缺组时不应提前提交。
- 聊天端若已经自带正文，直接渲染结构化区块即可。需要保留读者的选择时，用 `readingBlock(chat.readings[index], 'features')` 保存，后续交给 `planReadingFollowUp`。详见[独立应用的完整用例](https://github.com/9963KK/sayfig/blob/main/tests/consumer/client.ts)。

## 核对多处说法

已有应用可以直接用 `sourceBlock` 构建一张画布，正文和引用列表继续由应用管理。下面的两段输入模拟更正记录到达时的先后顺序。可以用同样的方式把真实流中的每段内容交给 `write`。

```js
import { mountMessage, sourceBlock } from 'sayfig/chat'

const message = mountMessage(document.querySelector('#answer'))
const rows = [
  { source: '官网', field: '开幕日期', value: '周五' },
  { source: '海报', field: '开幕日期', value: '周六' },
  { source: '邀请函', field: '开幕日期', value: '周五' }
]
const first = sourceBlock({ id: 'notice', rows })
if (first) message.render({ blocks: [first] })
const next = sourceBlock({ id: 'notice', rows: [
  ...rows, { source: '海报', field: '开幕日期', replaces: '周六', value: '周五' }
] })
if (next) {
  const stream = message.begin()
  const text = JSON.stringify({ blocks: [next] })
  stream.write(text.slice(0, -5))
  stream.flush() // 末条还没收齐，保留三处原话
  stream.write(text.slice(-5))
  stream.finish()
  message.setView('notice', { reading: { form: 'clippings' } })
  const file = await message.toPNG({ block: 'notice', width: 820, scale: 1 })
  console.log(file.type, message.readings[0].sources.links)
}
```

[看两种构图](https://9963kk.github.io/sayfig/features/#read-sources/agreement-register-forms) · [支持的事项与更正条件](API.zh-CN.md#核对来源与更正) · [独立应用的完整测试](https://github.com/9963KK/sayfig/blob/main/tests/consumer/client.ts)

## 让同一条消息支持几种比较

已有应用只需传入可选的 `context`。应用不提供这个参数时，组件沿用普通画布的渲染方式。模型或数据服务提供完整的原始记录，按原顺序输出，第一期也保留。

```js
import { mountMessage } from 'sayfig/chat'

const message = mountMessage(document.querySelector('#answer'), {
  context: { question: '哪个月增量最大？', blockId: 'sales' }
})
message.render({ blocks: [{
  id: 'sales', type: 'columns', measure: 'value', unit: '个',
  items: [126, 165, 148, 192, 205, 236].map((value, i) => ({
    label: (i + 1) + '月', value
  }))
}] })
console.log(message.snapshot.blocks[0].items.length) // 6 条原始记录
console.log(message.plan.spec.blocks[0].items.length) // 5 次相邻变化
message.setMetric('growthRate')
message.setView('sales', { chart: 'columns', style: 'swiss' })
message.render({ mode: 'patch', patches: [
  { id: 'sales', path: '/items/2/value', value: 168 }
] })
console.log(message.plan.decision.analysis.points)
```

`message.snapshot` 是提交后的原始数据，保留数据集绑定，供追问、存档和修改使用。`message.plan.spec` 是按当前口径计算的画布，`message.plan.decision` 说明数据来源、计算方式和可能需要确认的内容。艺术风格和手选图型只影响最终绘制。`setMetric` 重新使用快照计算，`setView` 不改计算结果。导出图片使用当前画面。重新加载已保存的消息时，将口径放在 `context.metric`，图形选择放在 `views`。

当回答包含多组数值时，为目标区块传入 `blockId`。新消息只有纯文字时，组件会在提交后尝试补图。已有数值块时，建议明确传入 [`measure` 的含义](UNDERSTAND.zh-CN.md)。来历不明的变化数据会保留原图供核对。若回答还包含外部正文、搜索来源或工具事件，继续让宿主管理这些内容。

Node.js 接入方可以调用 `planAnswer(result.spec, {question, blockId})`，其中 `result` 是 `resolvePage` 返回的完整有效结果。只在明确修改了已有原始记录后，才把第三个参数 `revised` 传为 `true`，让编辑后的数值优先于问题中的旧值。示例网站通过 `planning: 'metrics-v1'` 告知配套服务前端支持本地计算。其他服务只要遵循相同数据约定即可。

## 流式输出

如果后端已经转发 Sayfig SSE 事件或 Chat Completions 的 JSON 正文增量，可以直接传入浏览器的 Response。这里的接口由宿主提供。

```js
const controller = new AbortController()
const response = await fetch('/my/chat/visual', { signal: controller.signal })
await message.consume(response, { signal: controller.signal })
```

如果 SDK 已经解析了传输协议，在每次收到 JSON 字符串片段时调用 `write`。片段拼起来应该是一个完整画布对象。

```js
async function renderChunks(message, chunks, signal) {
  const stream = message.begin({ signal })
  try {
    for await (const chunk of chunks) {
      if (stream.closed) return
      stream.write(chunk)
    }
    return stream.finish()
  } catch (error) {
    stream.cancel()
    throw error
  }
}
```

中断后恢复最近一次完整结果。若 SDK 提供累积快照，不要把累计字符串当成增量重复追加。需要逐帧显示对象预览时，可用更底层的 [gen-board.update](API.zh-CN.md)。

## Markdown 和工具消息

Markdown 渲染器可在 `sayfig` 代码围栏闭合后执行 `message.render(JSON.parse(code))`。其他围栏继续由原来的代码组件处理。解析失败时保留原文。只有纯文字时，可在回答完成后调用 [understand](UNDERSTAND.zh-CN.md) 检查是否有可直接绘制的表格、数值或明确步骤。复杂内容仍需模型或应用提供结构化数据。

服务端可用 `import { makeGenTool } from 'sayfig'` 获取 `canvas_show` 的名称、描述和参数 schema。收到工具调用时，先核对工具名，按调用 ID 维护各自的实例。完整输入对象交给 `message.render(args)`。若使用 Chat Completions 的原始 SSE 参数流，调用 `message.consume(response, {toolIndex: 0})` 只提取指定序号的参数。正文、其他工具参数和检索结果应分别处理。模型密钥留在服务端。

## 首次绘制与构图决策

在发出请求前创建一条消息，并在等待响应头之前调用 `begin()`。这样，用户已经给全的记录可以先在本机预览。普通问题等待模型实际发来的内容。请求失败、取消或重试时，预览不会写入快照。

```js
import { consumeSSE } from 'sayfig'
import { mountMessage } from 'sayfig/chat'

const message = mountMessage(host, {
  context: { question },
  previewQuestion: true,
  composition: { auto: true }
})
const stream = message.begin({ signal })
try {
  const response = await fetch(endpoint, { ...request, signal })
  await consumeSSE(response, stream, {
    onSearch(event) {
      status.textContent = event.phase === 'start'
        ? '正在联网搜索' : '已找到 ' + event.count + ' 条来源'
    }
  })
} catch (error) {
  stream.cancel()
  throw error
}
```

消息上的 `message.board.dataset.preview` 在结束后移除。预览时可以读到以下状态。

| 状态 | 可见内容 |
| --- | --- |
| `question` | 提问里已给全的记录，先在本机绘制 |
| `periods` | 仅指定清晰的日期区间和作图意图，先显示日期和等待提示。日期不带数值 |
| `response` | 从响应片段中读到的内容。山水图按照匹配的日期填入已确认的点位，日期与预期不符就按实收的数据重排 |

如果对话端已经知道会收到哪些日期，调用 `message.begin({ periods: ['周一','周二','周三'] })` 或 `message.consume(response, { periods })` 可以直接预留位置。传入 2 至 12 个连续、唯一的时间标签，仅对这次请求有效。日期不匹配时按实收记录重排，中途取消会恢复原图。功能清单的「边回答边画」使用这一路径。

原始数据只有来自提问或响应的单一来源。确认前不宣布最高点，份额先预览原值。不要给 JSON 内容添加逐字打字延时，SDK 会按帧合并增量。每次工具搜索的状态由服务端可选的 `search` 事件传递，仅包含阶段和有效来源数。

`composition.auto` 默认关闭，示例网站已开启。用 `message.compositions` 获取每个图形的实际画法、推荐理由、视觉编码和被排除的候选。将 `composition.showValues` 设为 `false` 可隐藏插画上的数值。业务上明确共用整体时可以指定 `composition.whole`。参见[构图决策与限制](COMPOSITION.zh-CN.md)。

## 原值、增量和增长率

聊天示例在合适的图形旁提供「一图三问」。它需要一组 3 至 12 期、时间连续、单位相同的原始数量。选择一列可以查到计算依据，隐去数字、关闭对照图或导出 PNG 都在本机完成，不改动原回复。宿主可以直接用 `mountComparison` 做成自己的组件。[示例和边界](COMPARE.zh-CN.md)

### 在同一段对话里改数

[示例网站](https://9963kk.github.io/sayfig/)有两条操作路径。用「功能清单」比较同一组记录的画法，再点「应用到原图」。或者在图下打开「一图三问」，修改一项或多项，点「保留为新一轮」。原消息、来源和数据留在原位。按「撤销本轮」可以删除末尾的本地试算。

宿主也可以只采用本地判断。先选定一条已确认的原始时间序列，把追问或编辑器中的修改交给 `planFollowUp`。如果当前视图已经是增长率，用 `decision.analysis.input` 和 `inputUnit` 找回经过核对的原值。只有 `analysis.computed` 为真时，才可以据此从派生图恢复原值。

```js
import { mountMessage, planFollowUp } from 'sayfig/chat'

const original = {
  measure: 'value', relation: 'ordered', unit: '个',
  items: [126, 165, 148, 192, 205, 236].map((value, i) => ({
    label: (i + 1) + '月', value
  }))
}
const corrected = planFollowUp(original, '把三月改成 168 个')
if (corrected.action === 'apply') {
  const rate = planFollowUp(corrected.spec.blocks[0], '那增长率呢？')
  if (rate.action === 'apply') {
    const el = document.createElement('article')
    document.body.append(el)
    const next = mountMessage(el, {
      context: { question: '比较各期记录', metric: rate.metric },
      composition: { auto: true }
    })
    next.render(rate.spec)
  }
}
```

- `apply` 返回原值快照 `spec`、展示指标 `metric`、摘要 `summary` 和逐项修改 `edits`。保存原值快照，下一轮可以继续改动或重新计算。需要批量编辑时，第二个参数也可以传 `[{label:'3月',before:148,value:168}]`。任一旧值不匹配，整批都不会应用。
- `clarify` 提供 `reason`。聊天示例保留草稿，可以修改后重试，也可以明确选择「交给模型」。
- `pass` 表示没有足够依据在本地处理。宿主继续走普通对话流程。演示站只在最近完成的一轮有一组可用数列时尝试识别简短中文改数和指标追问。有附件、同时出现多张数值图、日期不连续或只是部分回答时，跳过自动试算。

示例站不会在查看清单、改数、撤销或应用风格时调用模型。「带入对话」只填入草稿。之后向模型发送普通问题时，近期聊天记录会包含保留的试算，便于继续讨论。复制功能链接只携带条目和示例位置。

### 在宿主上显示接收进度

启用 `previewQuestion` 后，`message.board.dataset.preview` 可能为 `question`、`periods` 或 `response`。预览图里的提问数据不加进模型的进度。对于一组可识别的数值记录，`dataset.received` 统计已经读到的连续有效数值。若提问中的时间范围或显式传入的 `periods` 与返回标签逐项对齐，`dataset.expected` 同时提供预期总期数。这两个属性都是字符串，重试、结束或取消会清除。无法确定总量时只显示已收条数。

含一张结构图时，`message.board.dataset.nodes` 和 `dataset.edges` 分别给出已确认的节点数与连线数。两端已出现的 `via` 会和节点一起计入进度。普通 `edges` 也可继续追加。重试、结束和取消都会清除计数。

## 让读者沿图追问

在 `mountMessage` 的配置中加入 `composition: { auto: true }`，让画布按流程、层级和协作关系选择构图。传入 `diagram` 时，建议写明 `structure`。节点可用鼠标或键盘选中。也可以把 `planStructureQuery` 返回的 `trace` 传给 `message.setView(id, { trace })`，突出当前图中的路径、同组成员或直接和间接依赖。修改连接后要重新查找。宿主若要支持改图，可用 `planStructureEdit` 生成下一轮内容，保留上一条消息。

[接入代码和边界](STRUCTURE.zh-CN.md) · [试改本轮流程](https://9963kk.github.io/sayfig/features/#map-flow) · [沿服务依赖查找](https://9963kk.github.io/sayfig/features/#map-network/services)

## 图表、风格与图片

```js
message.setView('sales', { chart: 'trend', style: 'swiss' })
const attachment = await message.toPNG({ block: 'sales' })
await message.downloadPNG({ block: 'sales', filename: '半年销量.png' })
```

- `block` 支持稳定 ID 或从 0 开始的区块序号。省略时导出本条画布的标题和内容，按阅读顺序排版。操作栏、宿主聊天界面和来源链接区不会进入图片。
- `toPNG` 返回 Promise，解析为 `image/png` Blob。`downloadPNG` 触发浏览器下载。两个接口也可直接在 `gen-board` 上使用。请在绘制结束后调用。
- 默认宽度为 820 CSS 像素，默认倍率为 2。可传入 `width`（320 到 2400）和 `scale`（1 到 4）。横向滚动的数据会尝试扩宽。单边上限 8192 像素，总面积上限 1600 万像素。超限时可分块下载或降到一倍。
- PNG 在本机使用 SVG、Canvas 和系统字体生成。页面的图片策略需允许 `data:`，下载需允许 Blob URL 和文件下载。受限 WebView 可以取 Blob 后交给原生端保存。外部媒体、自定义 Web 字体和第三方组件的复杂样式不保证复现。
- `chart` 可取 `auto`、`trend`、`columns`、`chart`、`donut`、`segments`、`radar`、`heatmap`、`stats`、`flowers`、`mosaic`。`style` 可取 `auto`、`botanic`、`abstract`、`shanshui`、`rhythm`、`swiss`、`weave`、`original`。选择 `original` 恢复基础画法。指定图表后保留图形结构。自动图表允许风格改变构图。
- 自定义工具栏时设置 `controls: false`。用 `message.snapshot` 保存原始数据，用 `onViewChange(index, view)` 单独记录选择，再将选择数组通过 `views` 恢复。数组与区块顺序对应，重排时由宿主按区块 ID 同步调整。

## 只发图片的机器人

在源码目录完成构建后，指定已安装的 Chromium 或 Chrome。示例仅在本地写入图片，不会向任何聊天平台发消息。

```sh
CHROME_PATH=/path/to/chromium node examples/render-png.mjs answer.json reply.png
```

`answer.json` 是包含 `blocks` 的对象。省略两个文件名会用内置数据写入 `sayfig.png`。示例使用开发依赖 `playwright-core`。部署时可以复用浏览器进程，为每次任务创建独立页面并限制并发和输入大小。服务端只接收结构化数据，避免执行用户提交的 HTML 或脚本。
