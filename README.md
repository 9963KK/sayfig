![Sayfig 说画](brand/assets/cover.svg)

# Sayfig 说画

**一边回答，一边成画。**　[English](README.en.md) · [API 手册](docs/API.zh-CN.md) · [贡献指南](CONTRIBUTING.md) · [视觉标识](brand/README.md)

「这周骑了多远？」

在运动应用里，AI 助手每报出一天的里程，Sayfig 就画出一段路线。周一的 12 公里是 12 个蓝点，周二的 18 公里是紧随其后的 18 个红点。到周日，126 个点连成了一周的骑行记录。

![一线骑完，七天的骑行记录逐日连成一条彩色路线，每点一公里，共 126 公里](docs/stream.gif)

「周六记错了，把 28 公里改成 32 公里。」

周六那段多出 4 个点，周日的起点也跟着移动。总里程从 126 变成 130 公里，前五天的点留在原位。

**Sayfig 给 AI 助手加上一张能随对话更新的画布。** 回答还没写完，读者就能看到已经画出的部分。下一轮对话可以在原图上改数字、补内容，或换一种画法。

## 还可以用在哪儿？

| 场景 | 第一次提问 | 接着改 |
| --- | --- | --- |
| 记账助手 | 「这个月钱花在哪儿了？」用环形图展示各类支出的占比。 | 「想看具体金额。」把同一份数据换成条形图，逐项标出金额。 |
| 通勤规划 | 「地铁和打车怎么选？」把时间、费用和步行距离放进一张对比表。 | 「骑车呢？」在原表加一列，三种方案并排看。 |
| 项目复盘 | 「这个版本是怎么上线的？」用时间线串起设计、开发、测试和发布。 | 「发布提前了一天。」只改发布节点的日期，其余记录不动。 |

同一份内容可以排成文档、看板、杂志或幻灯片。除了 23 种内置组件，你也可以为自己的数据设计图形。比如上面的骑行路线，换一种画法就是七朵花，每天一朵，每公里一片花瓣。

## 亲手试一试

[下载源码](https://github.com/9963KK/sayfig/archive/refs/heads/main.zip)并解压，用浏览器直接打开下面的文件。两个演示都用本地样例数据，无需模型密钥。

- [一线骑完](demo/sayfig.html)　点击「播放骑行数据流」，中途切换到「一周花事」。等七天画完，试试把周六从 28 公里改成 32 公里。路线按里程绘制，仅作示意。
- [连续编辑](demo/offline.html)　先把折线换成柱状图，再选「只看周末」。点一次「撤销」，全周数据就会回来，图表仍是柱状图。

## 接入自己的应用

应用负责获取数据、计算结果和调用模型。Sayfig 负责把模型返回的结构化内容画出来，并在后续对话中更新画面。

当前版本为 0.4.0，尚未发布到公共 npm。使用 Node.js 22，在仓库根目录运行以下命令。

```sh
npm ci
npm run demo
npm pack
```

在应用目录运行 `npm install /path/to/sayfig-0.4.0.tgz`。在页面中放入 `<gen-board></gen-board>`，然后在支持 ESM 的前端项目里运行下面的代码。先画出周一、周二的里程，等周三的记录到达，折线就会延长。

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

下一轮想看柱状图，只要改图表类型，三天的里程可以直接复用。

```js
board.patch({ id: 'ride', path: '/type', value: 'columns' })
```

接入模型时，让后端保管密钥并转发响应。在浏览器里从 `sayfig` 导入 `consumeSSE`，调用 `await consumeSSE(response, board.begin())`。[查看完整接入示例](docs/API.zh-CN.md#连接-sse-接口)

## 技术栈

- **TypeScript 和 Web Components**　浏览器通过 `<gen-board>` 嵌入画布，运行时无第三方依赖。
- **JSON 和 SSE**　按片段接收内容，局部更新画面。数据流中断时可恢复上一次成功提交的画面。骑行示例会等整条记录收齐再绘制，避免把还没传完的 28 公里画成 2 公里。
- **HTML 和 SVG**　内置组件支持五套主题。骑行路线和花束通过 `registerComponent()` 注册，见[示例源码](demo/art/studio.mjs)。
- **esbuild 和 Playwright**　打包离线演示，在本机安装 Chrome 或 Chromium 后运行 `npm test` 验证交互。

项目尚未选定开源许可证。开发计划和验证步骤见[贡献指南](CONTRIBUTING.md)。
