![Sayfig 说画](brand/assets/cover.svg)

# 一边回答，一边成画

**Sayfig（说画）是一个把艺术构图带进 AI 对话的实时可视化库。** 模型一边回答，画布一边绘制。我们在探索怎样借鉴不同的艺术风格，让一幅图既有美感，又能把读者关心的事讲清楚。

[在线对话](https://9963kk.github.io/sayfig/) · [功能清单](https://9963kk.github.io/sayfig/features/) · [文字版](docs/FEATURES.zh-CN.md) · [下载源码与离线演示](https://github.com/9963KK/sayfig/archive/refs/heads/main.zip) · [快速开始](#快速开始) · [API 手册](docs/API.zh-CN.md) · [English](README.en.md)

在[在线对话](https://9963kk.github.io/sayfig/)里试试「把一周阅读量画成花束」，再追问「换成几何拼图」。示例站使用 DeepSeek V4.1 Flash，每个 IP 每天最多 10 次，全站每天最多 100 次。对话保存在当前浏览器，问题、附件文字与近期上下文会发送给模型。

## 同一周的骑行，三种读法

七天的里程，该画成一条路、七朵花，还是一幅几何拼图？先看你想从中读出什么。下面三幅图同时接收每天的骑行记录。

<picture>
  <source media="(max-width: 620px)" srcset="docs/compositions-mobile.gif">
  <img src="docs/compositions.gif" alt="七天的骑行记录逐日到达，路线延伸、花朵开放、色块重新划分。最后修正周六里程，三幅图同步更新。">
</picture>

| 想知道什么 | 借鉴的构图 | 怎么读 |
| --- | --- | --- |
| 一周骑了多远？ | [地图绘制 · 一线骑完](docs/stream.gif) | 每公里沿示意路线落一个点，顺着线看七天怎样累积到 126 公里。 |
| 哪天骑得最远？ | [植物图谱 · 一周花事](demo/art/garden.mjs) | 一天一朵花，一公里一片花瓣。找到最大的一朵，就找到了骑行 28 公里的周六。 |
| 周末占了多少？ | [几何抽象 · 七日构成](demo/art/mosaic.mjs) | 用面积表示里程。周末两块红色合起来占拼图的 38.9%，也就是 126 公里中的 49 公里。 |

动图最后，周六从 28 公里改成了 32 公里。**路线多了四个点，周六的花多了四片花瓣，红色面积扩大到 40.8%。** 同一个改动，在三幅画里有三种表达。

## 从问题出发，选择画法

花束适合一眼找出骑得最远的那天。但要分清周四的 23 公里和周日的 21 公里，数花瓣就太费劲了。所以我们把里程写进花心，让人先看出差异，再读到准确数字。

你可以从 23 种内置组件开始，也可以像骑行示例一样，[自己定义一条数据怎样成为一个图形](demo/art/studio.mjs)。Sayfig 随数据到达逐步绘制，切换构图时沿用已有记录，下一轮对话还能在原图上继续修改。

## 快速开始

**先试效果**　[下载 ZIP](https://github.com/9963KK/sayfig/archive/refs/heads/main.zip) 并解压，直接用浏览器打开下面的文件。示例都使用本地数据，无需安装或模型密钥。

| 打开文件 | 试一试 |
| --- | --- |
| [demo/features.html](demo/features.html) | 搜索「占比」，展开几何构图和环形图，对照预览。内置组件都附有可复制的 JSON。 |
| [demo/sayfig.html](demo/sayfig.html) | 选「一起看」，点「重播」。等七天画完，勾选「把周六从 28 改为 32 公里」。 |
| [demo/offline.html](demo/offline.html) | 换成柱状图，选「只看周末」，再撤销一次。全周数据恢复，图表仍是柱状图。 |

**接入应用**　应用负责取数、计算和调用模型。Sayfig 接收模型生成的结构化数据，在浏览器里绘制并更新画面。

当前版本 0.4.0 尚未发布到公共 npm。使用 Node.js 22，在仓库根目录运行 `npm ci` 和 `npm pack`，再到应用目录运行 `npm install /path/to/sayfig-0.4.0.tgz`。

在支持 ES 模块的前端项目里放入 `<gen-board></gen-board>`，导入 `sayfig/element` 即可使用。三种构图如何接收同一条数据流，见[骑行示例的接入代码](demo/art/studio.mjs)。

<details>
<summary>用内置图表对比渠道人数和占比</summary>

产品周报里，先用条形图看各渠道带来的新用户数。追问「各自占多少？」时，只要改动图表类型，就能用原来的四条记录绘制环形图。

<picture>
  <source media="(max-width: 620px)" srcset="docs/channels-mobile.png">
  <img src="docs/channels.png" alt="同一组示例数据从条形图切换到环形图。共 1,200 人，搜索 480 人占 40%，推荐 300 人占 25%，广告 240 人占 20%，直接访问 180 人占 15%。">
</picture>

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

</details>

<details>
<summary>试试流式绘制，让折线随着新记录延长</summary>

前两天的里程先出现，800 毫秒后折线延长到周三。

```js
import 'sayfig/element'

const board = document.querySelector('gen-board')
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
