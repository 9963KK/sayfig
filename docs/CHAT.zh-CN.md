# 在对话里接入 Sayfig

[独立消息示例](https://9963kk.github.io/sayfig/embed/) · [完整 API](API.zh-CN.md) · [返回首页](../README.md)

例如，用户问「哪个月卖出的面包最多？」。聊天端可以沿用自己的头像、消息正文和引用列表，只把六个月的销量交给 Sayfig。每张图都能单独换图、换风格和下载。模型请求、鉴权和会话历史由原应用管理。

## 选一种接入方式

| 对话端能做什么 | 接入方式 | 可运行的起点 |
| --- | --- | --- |
| 网页、WebView 能运行脚本 | 加载单文件脚本，在消息容器中调用 `Sayfig.mountMessage` | [HTML 示例](../examples/embed.html) |
| React、Vue 可自定义消息组件 | 客户端挂载，一个消息 ID 对应一个组件实例 | [React](../examples/SayfigMessage.jsx) · [Vue](../examples/SayfigMessage.vue) |
| Markdown 可以扩展代码块 | 注册 `sayfig` 围栏，将 JSON 交给挂载实例 | [Markdown 接口](#markdown-和工具消息) |
| Agent 能发工具参数或结构化事件 | 识别工具名和调用 ID，按调用分别转发 JSON 片段 | [流式输出](#流式输出) |
| 机器人只允许图片附件 | 在受控的浏览器进程里生成 PNG，再交给机器人的附件上传接口 | [Node 示例](../examples/render-png.mjs) |

## 从一条消息开始

在仓库里运行 `npm ci` 和 `npm run build`。免构建网页可以直接复制 [sayfig-chat.global.js](https://9963kk.github.io/sayfig/embed/sayfig-chat.global.js)，使用 `<script src="./sayfig-chat.global.js"></script>`，通过全局变量 `Sayfig` 访问下方的 `mountMessage`。两种构建方式选一种即可。

使用打包工具时，在仓库运行 `npm pack`，在应用目录执行 `npm install /path/to/sayfig-0.4.0.tgz`。将 `<div id="answer"></div>` 放在消息内，在浏览器里运行下面的代码。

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
- `chart` 可取 `auto`、`trend`、`columns`、`chart`、`donut`、`segments`、`radar`、`heatmap`、`stats`、`flowers`、`mosaic`。`style` 可取 `auto`、`botanic`、`abstract`、`shanshui`、`rhythm`、`swiss`。指定图表后保留图形结构。自动图表允许风格改变构图。
- 自定义工具栏时设置 `controls: false`。用 `message.snapshot` 保存原始数据，用 `onViewChange(index, view)` 单独记录选择，再将选择数组通过 `views` 恢复。数组与区块顺序对应，重排时由宿主按区块 ID 同步调整。

## 只发图片的机器人

在源码目录完成构建后，指定已安装的 Chromium 或 Chrome。示例仅在本地写入图片，不会向任何聊天平台发消息。

```sh
CHROME_PATH=/path/to/chromium node examples/render-png.mjs answer.json reply.png
```

`answer.json` 是包含 `blocks` 的对象。省略两个文件名会用内置数据写入 `sayfig.png`。示例使用开发依赖 `playwright-core`。部署时可以复用浏览器进程，为每次任务创建独立页面并限制并发和输入大小。服务端只接收结构化数据，避免执行用户提交的 HTML 或脚本。
