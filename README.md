![Sayfig，流式 JSON 渲染组件](brand/assets/cover.svg)

# Sayfig 说画

**一边回答，一边成画。**　[English](README.en.md) · [API 手册](docs/API.zh-CN.md) · [贡献指南](CONTRIBUTING.md) · [视觉标识](brand/README.md)

Sayfig 把模型陆续输出的 JSON 渲染成可以继续编辑的界面。第一批数据到达时，浏览器就能开始画。下一轮对话里，模型可以只改一个标题、补一项数据，或把折线换成柱状图。

## 一线骑完

![七天的骑行记录逐日连成一条彩色路线，每点一公里，共 126 公里](docs/stream.gif)

周一骑了 12 公里，画布上落下 12 个蓝点。周二的 18 公里接上去，路线换成红色。等周日的记录到达，126 个点连成一周的骑行。路径是示意图，每个点代表 1 公里。

下载源码后，用浏览器打开 [交互介绍](demo/sayfig.html)。点击「播放骑行数据流」，等七天都画完，再把周六的 28 公里改成 32。轨迹会随之延长，前五天保持原位。

播放中也可以切换到「一周花事」，每公里变成一片花瓣。两种构图共用一个[自定义组件](demo/art/studio.mjs)，用本地数据模拟 SSE，不需要模型密钥。内置的 23 种组件包括图表、时间线、对比表和流程图。可以用[连续编辑演示](demo/offline.html)体验换图、回退和恢复。

## 在本地运行

当前源码版本为 0.4.0。使用 Node.js 22，克隆仓库后，在项目根目录运行以下命令。

```sh
npm ci
npm run demo
```

构建后打开 `demo/sayfig.html`。要在其他项目中使用，在本项目运行 `npm pack`，再到应用目录运行 `npm install /path/to/sayfig-0.4.0.tgz`。本版本未发布至公共 npm，请使用本地安装包。

## 接收第一段内容

在页面里放一个 `<gen-board></gen-board>`。在支持 ESM 的前端项目中运行下面的代码，观察同一段文字如何补全。

```js
import 'sayfig/element'

const board = document.querySelector('gen-board')
const stream = board.begin()
stream.write('{"blocks":[{"id":"ride","type":"text","text":"周六骑了')
stream.flush()
await new Promise(resolve => setTimeout(resolve, 800))
stream.write('28 公里"}]}')
stream.finish()
```

接模型时，让应用后端转发 SSE。从 `sayfig` 导入 `consumeSSE`，在浏览器中用 `await consumeSSE(response, board.begin())` 读取响应。服务端保留密钥，负责查询数据与业务计算。[完整示例与事件格式](docs/API.zh-CN.md#连接-sse-接口)

| 想做什么 | 从这里开始 |
| --- | --- |
| 模型还在写，先显示已知内容 | `board.begin()`、`stream.write()`、`stream.finish()` |
| 继续修改同一张画布 | 稳定的区块 ID、`board.patch()` 和可选的 `BoardHistory` |
| 给同一组数据换个读法 | 四种版式、五套内置主题、共用数据集 |
| 为某类信息设计专属图形 | `registerComponent()` 注册项目自己的绘制逻辑 |

## 项目边界

运行时无第三方依赖。浏览器端使用 Web Component，服务端可独立使用提示词、工具和校验函数。流中断时可以恢复到最近一次成功提交的画面。对于金额、里程这类容易被截断的数字，骑行示例等整条记录完整后再画。

项目在准备首次公开发布，开源许可证尚未选定。下一阶段的维护重点和验证方法见[贡献指南](CONTRIBUTING.md)。
