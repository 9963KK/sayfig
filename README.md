![Sayfig 说画](brand/assets/cover.svg)

# 一边回答，一边成画

**Sayfig 是为 AI 助手设计的流式可视化库。** 模型还在回答，图表、时间线或你自己设计的图形就能逐步呈现。用户追问时，可以在原图上改数据、换图表，保留其余内容。

[下载源码与离线演示](https://github.com/9963KK/sayfig/archive/refs/heads/main.zip) · [快速开始](#快速开始) · [API 手册](docs/API.zh-CN.md) · [English](README.en.md)

![一线骑完，七天的骑行记录逐日连成一条彩色路线，每点一公里，共 126 公里](docs/stream.gif)

**运动周报 · 一线骑完**　每收到一天的记录，路线上就多一段彩色的点，每点代表 1 公里。把周六从 28 改成 32 公里，路线多出 4 个点，前五天保持原位。你也可以把同一周画成七朵花，每公里一片花瓣。[查看这两种构图的源码](demo/art/garden.mjs)

## 在同一张图上回答追问

产品周报里，条形图方便比较各渠道带来的新增用户数。追问「各自占多少？」时，模型只需把图表类型改为环形图，四个渠道的名称和人数都可以复用。

<picture>
  <source media="(max-width: 620px)" srcset="docs/channels-mobile.png">
  <img src="docs/channels.png" alt="同一组示例数据从条形图切换到环形图。共 1,200 人，搜索 480 人占 40%，推荐 300 人占 25%，广告 240 人占 20%，直接访问 180 人占 15%。">
</picture>

- **做数据分析助手**　让用户在同一组数据上换图、改标题，或撤销上一步。更新失败时，画布会恢复到上次成功提交的状态。
- **做项目周报**　用时间线标出里程碑，用对比表列出方案。开会时把同一页切成幻灯片，无需让模型再生成一遍。
- **设计自己的图形**　从 23 种内置组件开始，也可以[注册自定义组件](demo/art/studio.mjs)，自己决定一条记录在画面上如何呈现。

## 快速开始

**先试效果**　[下载 ZIP](https://github.com/9963KK/sayfig/archive/refs/heads/main.zip) 并解压，直接用浏览器打开下面的文件。两个演示都用本地样例数据，无需安装或模型密钥。

| 打开文件 | 试一试 |
| --- | --- |
| [demo/sayfig.html](demo/sayfig.html) | 播放骑行记录，中途切换到「一周花事」，看同一批数据如何变成花瓣。 |
| [demo/offline.html](demo/offline.html) | 换成柱状图，选「只看周末」，再撤销一次。全周数据恢复，图表仍是柱状图。 |

**接入应用**　应用负责取数、计算和调用模型。Sayfig 接收模型生成的结构化数据，在浏览器里绘制并更新画面。

当前版本 0.4.0 尚未发布到公共 npm。使用 Node.js 22，在仓库根目录运行 `npm ci` 和 `npm pack`，再到应用目录运行 `npm install /path/to/sayfig-0.4.0.tgz`。

在页面中放入 `<gen-board></gen-board>`。下面的例子复现上面的渠道分析，先显示人数，再用一行代码切到占比。

```js
import 'sayfig/element'

const board = document.querySelector('gen-board')
const items = [
  { label: '搜索', value: 480 },
  { label: '推荐', value: 300 },
  { label: '广告', value: 240 },
  { label: '直接访问', value: 180 }
]

board.update({
  blocks: [{ id: 'sources', type: 'chart', unit: '人', items }]
}, { final: true })
```

用户追问时，复用同一张画布。

```js
board.patch({ id: 'sources', path: '/type', value: 'donut' })
```

<details>
<summary>试试流式绘制，让折线随着新记录延长</summary>

在上面的页面中运行以下代码。前两天的里程先出现，800 毫秒后折线延长到周三。

```js
const stream = board.begin()
stream.write('{"blocks":[{"id":"ride","type":"trend","unit":"km","items":[')
stream.write('{"label":"周一","value":12},{"label":"周二","value":18}')
stream.flush()
await new Promise(resolve => setTimeout(resolve, 800))
stream.write(',{"label":"周三","value":9}]}]}')
stream.finish()
```

接入模型时，在后端保管密钥并转发响应。前端从 `sayfig` 导入 `consumeSSE`，调用 `await consumeSSE(response, board.begin())`。[查看完整接入示例与事件格式](docs/API.zh-CN.md#连接-sse-接口)

</details>

## 技术栈

- **TypeScript、Web Components、HTML 和 SVG**　通过 `<gen-board>` 嵌入画布，运行时无第三方依赖。
- **JSON 和 SSE**　逐段接收模型输出，局部更新画面。骑行示例等每条记录完整后再画，避免把还没传完的 28 公里显示成 2 公里。
- **esbuild 和 Playwright**　用 `npm run demo` 生成离线演示，安装 Chrome 或 Chromium 后运行 `npm test` 验证交互。

项目尚未选定开源许可证。[贡献指南](CONTRIBUTING.md) · [视觉标识](brand/README.md)
