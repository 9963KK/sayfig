<p align="center">
  <img src="brand/assets/cover.svg" width="360" alt="Sayfig 说画">
</p>

<p align="center">
  <a href="https://9963kk.github.io/sayfig/">在线试用</a> ·
  <a href="https://9963kk.github.io/sayfig/features/">功能清单</a> ·
  <a href="docs/EXPERIMENTS.zh-CN.md">探索总览</a> ·
  <a href="docs/CHAT.zh-CN.md">接入对话端</a> ·
  <a href="#快速开始">快速开始</a> ·
  <a href="docs/API.zh-CN.md">API 手册</a> ·
  <a href="README.en.md">English</a>
</p>

**一眼看懂，也愿意多看一眼。**

在 Sayfig（说画）里，画面随着 AI 的回答一点点成形。我们从绘画和书刊设计中汲取灵感，试着为不同的内容找到恰当的构图，让画面的美感来自信息本身。

## “恰好两端”包括三端都有的搜索吗？

把网页、桌面、手机三份功能清单排在一起。**数实心花瓣**，两瓣的有导出、批注和离线阅读。想知道「导出」具体在哪两端，沿着右图那根线就能找到网页和桌面。

[![同一份资料的两种构图。左图把相同归属的名称印在一起，右图把名称和所属清单织在交点上。](docs/group-guide.png)](https://9963kk.github.io/sayfig/features/#read-groups/exactly-seals-forms)

试着[把「导出」也加到手机端](https://9963kk.github.io/sayfig/features/#read-groups/exactly-seals-forms)。它会多一瓣，织谱里也会多一个结。再把问题改成[至少两端](https://9963kk.github.io/sayfig/features/#read-groups/exactly-seals-pair)，搜索和同步也算了进来。

[比较指定两端的差异](https://9963kk.github.io/sayfig/features/#read-groups/pairdifference-weave-i12-forms) · [看一组怎样包住另一组](https://9963kk.github.io/sayfig/features/#read-groups/check-containment-nest-forms) · [三种画法的取舍](docs/GROUPS.zh-CN.md) · [接入自己的对话](docs/CHAT.zh-CN.md#从文字流里读出多组清单)

## 哪个渠道表现更好？

甲有 1,000 人访问，60 人下单。乙有 200 人访问，20 人下单。摊开[两把标尺](https://9963kk.github.io/sayfig/features/#read-rates/countrate-spread-forms)，向左看，下单的人在甲更多。向右看，乙的转化率更高，10% 对 6%。

试着把乙的访问人数改为 400。左边的两条都不动。右边乙的转化率减半，降到 5%，甲的红条成了较长的那一条。[换个问题](https://9963kk.github.io/sayfig/features/#read-rates/count-spread-pair)或[换种画法](https://9963kk.github.io/sayfig/features/#read-rates/countrate-spread-forms)，随时能点回那两个原数。

在自己的应用中，用 [`compareRates` 和 `rateBlock`](docs/API.zh-CN.md#人数和比例) 就能复用这套计算和构图。[迭代流程与安装验证](docs/ITERATION.zh-CN.md)

## 邀请函写周五，海报却写周六

再来一份写着周五的官网公告，分歧就消失了吗？在[对位表和剪报栏](https://9963kk.github.io/sayfig/features/#read-sources/agreement-register-forms)上点一下海报，看看原话。再点「在图上试」，海报明确更正了日期。原来的「周六」仍能查到，还可以顺着它找到更正的那一句。

把三份记录交给 [`compareSources` 和 `sourceBlock`](docs/API.zh-CN.md#核对来源与更正)，就能在自己的应用中复用这一过程。

## 自带投影仪，还要向哪家场馆确认白板？

放映会需要投影和白板。甲馆没有投影，白板待确认。乙馆两样都有。丙馆有投影，明确没有白板。

[![门廊剪纸用敞开的门标出乙馆，甲馆和丙馆都上了闩。下方条件矩阵的白板一列依次为问号、勾和横线。](docs/reading-guide.png)](https://9963kk.github.io/sayfig/features/#read-options/check-gaps-doors-forms)

先看门廊，只有乙馆能直接用。再沿着矩阵的白板一列往下看，需要再打个电话的是甲馆。**哪一家能用**和**哪一项要问**，值得用不同的构图回答。

[对照两种画法](https://9963kk.github.io/sayfig/features/#read-options/check-gaps-doors-forms) · [三场会议都重叠，哪两场抢了同一间会议室？](https://9963kk.github.io/sayfig/features/#read-schedule/meeting-venue-overprint-pair) · [原文、构图与依据](docs/READING.zh-CN.md)

## 哪两项只在新版清单里？

[![套色拱窗把同步和协作放在右侧，对生叶谱在这两项右边各画一片叶。](docs/list-guide.png)](https://9963kk.github.io/sayfig/features/#read-lists/difference-arches-forms)

看蓝色拱窗，或者沿着叶茎往下找。答案都是「同步」和「协作」。在[双图里](https://9963kk.github.io/sayfig/features/#read-lists/difference-arches-forms)点「在图上试」，把「导出」也加到新版。左图里的「导出」会移进两扇窗重叠的地方，右图会为它添一片叶。

[试自己的清单](https://9963kk.github.io/sayfig/features/#read-lists) · [看看你更喜欢哪幅](https://9963kk.github.io/sayfig/features/#evaluation/lists) · [为什么这样画，怎样验证](docs/EXPERIMENTS.zh-CN.md)

### 画出来，真的更好读吗？

在[读图与审美](https://9963kk.github.io/sayfig/features/#evaluation/options)里，试着用原文和两种构图分别做判断，再用新材料选出更喜欢的画面。你可以核对每次选择、用时和原文依据。遇到误读，偏好票再多也不能替它过关。[怎么评，如何改](docs/EVALUATION.zh-CN.md)

## 一本杂志，三种读法

一篇稿件要走过几道关，插画归哪个组，编辑又在和谁合作？顺着一条线读，时而读到先后，时而找到归属。有时，只是看见两个人如何一起完成一件事。

[![稿件退修后回到初审。摄影和插画都属于视觉组。编辑接收作者的稿件和美编的反馈，与插画师合作。](docs/structure-guide.png)](https://9963kk.github.io/sayfig/features/#map-flow)

[跟着稿件走一遍](https://9963kk.github.io/sayfig/features/#map-flow) · [把枝叶换成色框](https://9963kk.github.io/sayfig/features/#map-tree) · [看看谁和谁合作](https://9963kk.github.io/sayfig/features/#map-network)

在[对话](https://9963kk.github.io/sayfig/)里点「梳理编辑部层级」，发送后问「谁和插画同组？」。接着说「把插画移到内容组下面」，再问一次。你会看见插画换了一根枝条，同组的栏目从摄影变成了访谈和专题。若一开始说的是「让插画也归内容组」，图就会保留两个上级，从树变成一张网。

模型逐段发来节点和连接，画布边读边画。已经画清楚的关系，可以[在本机查找和修改](docs/STRUCTURE.zh-CN.md)，也可以下载成 PNG。

## 广告带来了 60% 的注册，也带来了最多的付费用户吗？

以产品分析助手为例，用户先问「这批新用户从哪儿来？」看完注册人数，又追问「只看 30 天内付费的人呢？」

<picture>
  <source media="(max-width: 620px)" srcset="docs/channels-zh-small.gif">
  <img src="docs/channels-zh.gif" alt="示例数据逐项绘成条形图，再切换成两幅几何拼图。广告、搜索、好友邀请分别带来 600、300、100 名注册用户，其中分别有 10、14、26 人在 30 天内付费。">
</picture>

**好友邀请带来的付费用户最多。** 通过好友邀请注册的有 100 人，占全部注册用户的 **10%**。其中 26 人付了费，占全部 50 名付费用户的 **52%**。

条形的长短方便我们比较人数。要看各个渠道所占的份额，我们借鉴了几何抽象画的构图。两幅画一样大，每个渠道也保留了自己的颜色。代表好友邀请的黄色，在第一幅里只占右下角的一小块，在第二幅里却占了半幅还多。

[在对话里试试](https://9963kk.github.io/sayfig/) · 复制下面这组示例数据，再换成你自己的。

> 广告、搜索、好友邀请分别带来 600、300、100 名注册用户，其中 30 天内付费的分别有 10、14、26 人。请用两幅几何拼图比较注册和付费来源，保持渠道顺序一致。哪个渠道带来的付费用户最多？

## 遮住数字，哪一天卖出的书最多？

山脊上的圆点、花心的高度、色块的面积，都在讲同一家书店的七天。试着先找出卖得最好的一天，再看哪两天的销量最接近。

[![同一周的书店销量，分别画成山水、花圃、几何拼图、色环、横条和织带](docs/composition-grid.png)](https://9963kk.github.io/sayfig/features/#composition/books-overview-blind)

[揭开数字](https://9963kk.github.io/sayfig/features/#composition/books-overview) · [换成每天的增减](https://9963kk.github.io/sayfig/features/#composition/books-change) · [我们怎样选择构图](docs/COMPOSITION.zh-CN.md)

在功能清单的「比较艺术构图」里，改动一天的销量就能看到六幅图一起变化。点「试读一下」，还可以用普通柱状图做对照，看看读得最准的画法和你最喜欢的画法是否一致。

[哪一个月表现最好？](https://9963kk.github.io/sayfig/features/#period-comparison/coffee-blind) 同一家咖啡摊，沿山脊看销量，沿织带看多卖了几杯，沿圆点看增长率。试着找出三行的最高点，再把两个月的上期都按 100 杯算，看看顺序为什么变了。[设计与接入](docs/COMPARE.zh-CN.md)

## 还可以用在哪些场景？

| 用户想做的事 | Sayfig 怎么呈现 |
| --- | --- |
| 「数据还没传完，我想先看趋势。」 | 随记录到达逐步延长折线。流中断时，可恢复到最近一次完整结果。 |
| 「把下单、库存不足、退款的几种情况画给我看。」 | 模型给出节点和连线，流程图组件自动安排位置，标出分支和回路。 |
| 「把这份分析拿去开会讲。」 | 同一组内容可以排成文档、看板、杂志或逐页演示，切版式时保留数据。 |
| 「我想把半年的阅读记录画成一束花。」 | 自定义组件可以把月份画成花朵，用花的大小表示阅读量，在花下标出准确页数。 |

[查看 24 种内置组件](docs/FEATURES.zh-CN.md) · [预览版式和主题](https://9963kk.github.io/sayfig/features/) · [花束与几何拼图的绘制代码](src/chat/graphics.mjs)

## 同一组数据，换个问法呢？

面包店上半年，六月卖得最多，四月比上月多卖的个数最多，二月的增长率却最高。把三月的销量从 148 改到 168，哪一个答案会变？

在[功能清单](https://9963kk.github.io/sayfig/features/#understand)里改一次三月的数字，再点「接着试」。隐去数字，试试从花心的高低找出销量最高的月份。再看山脊怎样随每笔记录延伸，最后把原值、增量和增长率放在同一条时间轴上核对。

在[对话](https://9963kk.github.io/sayfig/)里，打开「功能清单」还能用本轮的时间记录试画。选好构图后直接应用到原图。试算可以保留为新一轮，接着问「那增长率呢？」或撤销本轮。

[对照三种读法](https://9963kk.github.io/sayfig/features/#period-comparison/bakery) · [接入信息理解](docs/UNDERSTAND.zh-CN.md) · [研究与实验记录](docs/RESEARCH.zh-CN.md)

## 把一张图放进自己的对话

给每条消息留一个容器，把图表数据交给 Sayfig。读者可以换图、换风格或下载 PNG。原来的输入框、对话记录和模型连接继续由你的应用管理。

```js
import { mountMessage } from 'sayfig/chat'

const message = mountMessage(document.querySelector('#answer'), { style: 'botanic' })
message.render({ blocks: [{
  id: 'books', type: 'columns', unit: '页',
  items: [{label: '周一', value: 12}, {label: '周二', value: 18}]
}] })
```

默认颜色跟随系统深浅色，如果你的页面固定为浅色或深色，再传 `scheme: 'light'` 或 `scheme: 'dark'`。

[在线试用单条消息](https://9963kk.github.io/sayfig/embed/) · [原生网页、React、Vue、工具消息和机器人接入指南](docs/CHAT.zh-CN.md) · [安装步骤](#快速开始)

## 追问时，怎样保留原图？

应用负责调用模型、查询数据和计算指标。Sayfig 接收结构化输出，在浏览器里绘制和更新画面。

上面的动图使用本地示例数据。第一张图已经画好，第二轮只需保留它，再追加付费人数。这里的 `paid` 是按渠道排列的付费记录。

```js
board.update({
  mode: 'update',
  blocks: [
    { keep: 0 },
    { id: 'paid', type: 'chart', items: paid, unit: '人' }
  ]
}, { final: true })
```

再把两张条形图换成几何拼图。两条修改一起提交，原来的六个数字都不用重发。

```js
board.patch(
  { id: 'signups', path: '/type', value: 'mosaic' },
  { id: 'paid', path: '/type', value: 'mosaic' }
)
```

`mosaic` 是示例注册的自定义组件。使用内置的 `donut` 或 `segments` 可以直接画环形图或占比条。

<details>
<summary>运行上面的渠道对比示例，无需模型密钥</summary>

用 Node.js 22 在仓库根目录运行 `npm ci` 和 `npm run build`。把下面的代码保存为根目录下的 `example.html`。运行 `python3 -m http.server 8000 --bind 127.0.0.1`，打开 [本地示例](http://127.0.0.1:8000/example.html)，点击按钮切换画法。

```html
<!doctype html>
<meta charset="utf-8">
<button id="switch">切换画法</button>
<gen-board layout="dashboard"></gen-board>
<script type="module">
  import './dist/element.js'
  import { styleBoard } from './dist/chat/graphics.mjs'

  const board = document.querySelector('gen-board')
  styleBoard(board)
  const rows = values => ['广告', '搜索', '好友邀请'].map(
    (label, i) => ({ label, value: values[i] })
  )
  const paid = rows([10, 14, 26])
  board.update({
    blocks: [{ id: 'signups', type: 'chart', title: '注册用户', note: '注册用户',
      items: rows([600, 300, 100]), unit: '人' }]
  }, { final: true })

  board.update({
    mode: 'update',
    blocks: [{ keep: 0 }, { id: 'paid', type: 'chart',
      title: '30 天内付费', note: '30 天内付费', items: paid, unit: '人' }]
  }, { final: true })

  document.querySelector('#switch').onclick = () => {
    const value = board.snapshot.blocks[0].type === 'chart' ? 'mosaic' : 'chart'
    board.patch({ id: 'signups', path: '/type', value },
                { id: 'paid', path: '/type', value })
  }
</script>
```

</details>

## 快速开始

**先看效果。** [下载源码](https://github.com/9963KK/sayfig/archive/refs/heads/main.zip) 并解压，用浏览器打开 `demo/features.html`。搜索「占比」，展开组件，查看渲染效果和对应的 JSON。打开 `demo/offline.html` 可以试换图、撤销、重做和失败回滚。

**接入已有应用。** 用 Node.js 22 从源码构建候选版 0.5.0-rc.5。也可以直接安装 [Releases](https://github.com/9963KK/sayfig/releases) 里的压缩包，跳过下面四行。

```sh
git clone https://github.com/9963KK/sayfig.git
cd sayfig
npm ci
npm pack
```

在你的前端项目里运行 `npm install /path/to/sayfig-0.5.0-rc.5.tgz`，在页面上放置 `<gen-board></gen-board>`。让后端转发模型生成的画布 JSON 片段，前端用下面的函数接收响应。

```js
import 'sayfig/element'
import { consumeSSE } from 'sayfig'

const board = document.querySelector('gen-board')
export function renderAnswer(response) {
  return consumeSSE(response, board.begin())
}
```

[后端事件格式与完整接入示例](docs/API.zh-CN.md#连接-sse-接口) · [给模型的排版提示词](src/presenter-prompt.ts) · [连续编辑与历史版本](docs/API.zh-CN.md#020-连续编辑)

<details>
<summary>在线演示的额度与数据处理</summary>

演示站使用 DeepSeek V4.1 Flash，每个 IP 每天最多 10 次，全站每天最多 100 次。对话保存在当前浏览器。发送消息时，问题、附件文字和近期上下文会交给模型。所有对话默认支持联网。需要检索时，搜索关键词会交给搜索服务，回答下方可查看检索来源。请勿提交敏感内容。

</details>

## 技术栈

TypeScript 编写核心库，Web Components 封装画布，HTML 和 SVG 负责绘制，JSON 和 SSE 用于流式传输。运行时无第三方依赖。项目用 esbuild 构建示例，用 Playwright 测试浏览器交互。

[贡献指南](CONTRIBUTING.md) · [视觉标识](brand/README.md) · 项目尚未选定开源许可证。
