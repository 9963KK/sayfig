# 一篇稿件被退回，接下来去哪儿？

在出版流程里，编辑要决定稿件去哪儿。在组织架构里，编辑有自己的归属。换一个问题，想知道谁和编辑一起工作，连线又有了不同的含义。**先问读者要沿着什么找答案，再选择画面里的线、分叉和边界。**

[在对话里试](https://9963kk.github.io/sayfig/) · [看流程](https://9963kk.github.io/sayfig/features/#map-flow) · [找归属](https://9963kk.github.io/sayfig/features/#map-tree) · [查联系](https://9963kk.github.io/sayfig/features/#map-network)

## 信息理解

如果第一条消息同时给出连接和一个明确问题，Sayfig 会先在原图里找依据。例如，问「插画由哪组负责」只突出视觉组和插画之间的连线。问「谁和编辑有直接联系」保留所有与编辑直接相连的对象。问「退修后要回到哪一步」时，只有原文明确给出退修和返回两条连接，才会标出回路。

用 `understand({ question })` 读取 `goal` 和可选的 `trace`。连接顺序变化后要重新求出下标。`mountMessage` 收到模型回复时会按实际图重新定位，手动指定的追踪结果优先。

| 读者想找到什么 | 足够作图的事实 | 要保留的区别 |
| --- | --- | --- |
| 初审没通过，稿件去哪儿？ | 从哪一步到哪一步，什么条件下走这条路 | 一次退修可以回到初审。不同分支也可以汇合到同一步 |
| 插画属于哪个组？ | 哪个上级直接包含哪个成员 | 同级之间没有先后。移动一个组时，它的成员跟着移动 |
| 编辑收到了谁的稿件，又和谁合作？ | 联系的两端、动词、方向 | 投稿有方向，合作是对等的。两人之间也可能有多种联系 |

`understand` 能读取明确的箭头、分支条件、逐层缩进、下设关系和部分明确的中文动词。例如「甲向乙投稿，乙与丙合作」可以写成「关系图：甲 → 乙：投稿。乙 ↔ 丙：合作」。后一种写法里的 `↔` 表示一条对等联系。来回两个不同的动作要分别写出来。

只有「编辑、作者、画家」三个名字，无法知道他们如何合作。像「先选题，再约稿，最后校对」这样已经标明顺序的句子，可以直接作图。普通长文、隐含关系或复杂的指代留给模型或宿主解释。要求只用文字时保留文字。日期明确的事件保留时间线。分组没有声明跨组关系时不连线。

对一张完整的 `diagram`，如果提问明确给出连接、两边节点名称唯一且集合相同，`planAnswer` 会核对连线。发现漏掉、画反或改写条件时，展示层采用原文连接并返回 `notice`，提醒核对说明文字。原始回复仍在 `message.snapshot`。多张图、合并的名称、带分组的图和已提交的补丁不做这种替换。节点名称或措辞的相似度不能证明两者相同。

## 艺术构图

| 用途 | 构图与候选键 | 图上能直接读到的事实 |
| --- | --- | --- |
| 分支与返工 | 换乘线路 `swiss` | 箭头给出去向，菱形表示分岔或汇合，虚线从外侧绕回。站距不表示耗时 |
| 沿步骤阅读 | 水路长卷 `shanshui` | 从上往下沿水路走，流向、分流和汇流跟随真实路径。长步骤可在岸边换行 |
| 直属成员 | 枝叶谱系 `botanic` | 同层对齐，同一枝上的成员有共同的上级。沿枝条回溯能找到归属 |
| 分类与包含 | 嵌套色版 `abstract` | 外框包住直接成员及其子树。框的面积由文字和子项排版决定，不表示权重 |
| 查找直接联系 | 星座连线 `rhythm` | 每个成员用等大的几何图形标记。方向和关系由箭头及动词给出，圆周位置不代表排名 |
| 逐条核对 | 关系织谱 `weave` | 一行一条联系，只有线两端的标记属于该行。屏幕过窄或文字过长时逐行写出两端 |

换一种构图，仍应能回答刚才的问题。比如在[编辑部](https://9963kk.github.io/sayfig/features/#map-tree)把插画从视觉组移到内容组，枝干的接点和色框的边界都要跟着改变。只替换颜色无法表达这次调动。

[决策代码](../src/structure-plan.ts)会先排除容易误读的画法。树出现多个上级、环或对等关系时，保留原连接并按关系图处理。流程中的返工线如果从两边绕都会穿过别的站点，优先逐行画出路径。成员超过七个、同一对有多条联系，或文字过长时也会优先选织谱。主节点和分组有额外含义时保留基础图。数量界限是这版布局的取舍。

这几种做法有三个设计参考。伦敦交通博物馆的 [Harry Beck 线路图馆藏](https://library.ltmuseum.co.uk/portal/Default/en-GB/RecordView/Index/106)启发了用站点和转折表达连接。Reingold 与 Tilford 的 [Tidier Drawings of Trees](https://reingold.co/tidier-drawings.pdf)讨论了树的对齐和居中，这里用叶节点分配空间，把父节点放在首尾子节点的中间。Ghoniem 等人的[可读性实验](https://web.cs.dal.ca/~sbrooks/csci4166-6406/seminars/readings/Ghoniem-GraphReadability_InfoVis04.pdf)比较了节点连线图与邻接矩阵在不同任务中的表现。说画的织谱采用一行一条边的布局，以上研究没有验证本项目的具体阈值。

## 实时生成

`diagram` 最多容纳 16 个节点、24 条连线。每个节点使用稳定、唯一的 `id`。把来自已知节点的连线放在新节点的 `via` 里，回到已出现节点的连线放在 `edges` 里。两处的连线合计校验。旧的 `nodes + edges` 格式仍可使用。

```js
import { mountMessage } from 'sayfig/chat'

const flow = {
  type: 'diagram', id: 'article', structure: 'flow',
  nodes: [
    { id: 'in', label: '投稿' },
    { id: 'review', label: '初审', via: [{ from: 'in' }] },
    { id: 'print', label: '付印', via: [{ from: 'review', label: '通过' }] },
    { id: 'revise', label: '修改', via: [{ from: 'review', label: '退修' }] }
  ],
  edges: [{ from: 'revise', to: 'review', label: '重投' }]
}
const message = mountMessage(document.querySelector('#answer'), {
  context: { question: '稿件退修后回到哪一步？' },
  previewQuestion: true, composition: { auto: true }
})
message.render({ blocks: [flow] })
```

接实时模型时，把最后一行换成 `await message.consume(response)`，或将同一个 JSON 文档的文本增量送入 `message.begin()` 返回的流。见[对话端协议](CHAT.zh-CN.md#流式输出)。服务端可以使用[提示词](../src/presenter-prompt.ts)或自己的工具协议。演示站通过 `structures: 'links-v1'` 选择对应的模型指令。

- **提问已写清关系**时，`previewQuestion` 可以立即画出用户提供的结构。标志为 `data-preview="question"`。
- **模型正在输出**时，节点对象完整后才出现。只有两个端点都存在，且连线对象完整时才连线。单张结构图的接收进度见 `message.board.dataset.nodes` 和 `dataset.edges`，以实际返回为准。浏览器同一帧内收到的多段内容可以合并绘制。
- **结束、取消或重试**时清除进度。取消可恢复上次提交的图。上游如果整段缓冲，用户可能直接看到完整回答。功能清单的「分步播放」在本机重放同一组关系，方便慢看绘制顺序。

## 多轮交互与编辑

```js
import { planStructureQuery, planStructureEdit } from 'sayfig/chat'

const answer = planStructureQuery(flow, '从修改到付印怎么走？')
if (answer.action === 'inspect') {
  message.setView('article', { trace: answer.trace })
  console.log(answer.summary)
}

const change = planStructureEdit(flow, '在初审和付印之间加入校对')
if (change.action === 'apply') {
  const next = mountMessage(document.querySelector('#next'), {
    composition: { auto: true }
  })
  next.render(change.spec)
  await next.downloadPNG({ block: 'article', filename: '校对流程.png' })
}
```

`planStructureQuery` 只查图中已有的连接。找路径时沿箭头前进，对等关系可双向经过。返回经过连线最少的一条可达路径，无法据此推断哪条路更快或更可能发生。问直接关系时只走一条连线。问全部上级、全部下级或直接和间接依赖时，沿指定方向展开可达的分支。高亮引用当次图中的节点 ID 和边序号，换图或编辑后需重新查找。

`planStructureEdit` 接收明确的中文请求或按 ID 指定的操作。可以改名、在流程中插入一步、移动分支、增加子项、增删连线，也能一次添加新成员和相应的联系。在分支上插入步骤，原条件留在分岔处。两者返回 `clarify` 时应展示原因，返回 `pass` 时可继续交给模型。演示站只把最后一轮唯一的完整图形当作省略主语的目标。也可以打开某张图下方的「调整结构」，预览后保留为新一轮。

### 对话里可直接试的说法

| 在这张图上 | 沿图查找 | 修改 |
| --- | --- | --- |
| 稿件流程 | 初审通过后去哪一步？ | `在初审新增分支：存疑到复核` |
| 编辑部层级 | 谁和插画同组？ | `把插画移到内容组下面` |
| 协作关系 | 谁向编辑投稿？ | `新增成员译者，向编辑交稿` |
| 服务依赖 | 谁依赖风控服务？ | `新增连线 订单服务 → 账户服务：依赖` |

“移动”和“也属于”会产生两张不同的图。在最初的编辑部图中试试下面三句。

1. `让插画也归内容组`。保留视觉组的归属，新增内容组的连线。枝叶图会切换为能容纳两个上级的关系图。
2. `插画属于哪些组？`。两条归属同时高亮。要查看同事，可指定其中一组，如“视觉组有哪些下级？”。
3. `取消插画在内容组的归属`。当每位成员都只有一个上级，图又可以按层级展开。

按动词或分支条件查找时，要与当前图中的标签一致。新成员、分支及其连接会一起通过校验后再加入图中。调用接口时也可用 `{ op: 'attach', anchor: 'review', label: '复核', relation: '存疑', direction: 'out' }` 明确指定方向。这里的 `anchor` 是已有节点的 ID。

### 沿着同一张图，问远一点

[订单服务的依赖图](https://9963kk.github.io/sayfig/features/#map-network/services)里，箭头从使用方指向被依赖的服务。同一张图上能问出几种不同范围的问题。

| 问法 | 应当突出哪些连接 |
| --- | --- |
| 订单服务依赖哪些服务？ | 只到库存和支付 |
| 订单服务直接或间接依赖哪些服务？ | 展开库存和支付各自的分支，直到目录和账户 |
| 从订单服务到账户服务怎么走？ | 只经过支付、风控，保留通往账户的一条最短路径 |
| 哪些服务直接或间接依赖账户服务？ | 从账户反向查找，先到风控，再到支付和订单。箭头本身保持原向 |

只有标成相同动词的有向连接才会进入依赖分支。遇到多路汇合或循环，图上保留所有经过的连接，文字按最少经过的连接数列出每一项。图只能说明已知的依赖，无法据此断定故障一定会传到哪里。

### 三个能复查的变化

| 试用 | 动作 | 应看到的变化 |
| --- | --- | --- |
| [工单分流](https://9963kk.github.io/sayfig/features/#map-flow/tickets) | 在回访和结单之间加确认 | 两组仍然先汇合到回访，后面才出现确认 |
| [图书分类](https://9963kk.github.io/sayfig/features/#map-tree/books) | 把绘画移到馆藏下 | 水彩和油画一起移动，直属上级仍是绘画 |
| [服务依赖](https://9963kk.github.io/sayfig/features/#map-network/services) | 增加订单服务到账户服务的直接依赖 | 再查路径时只突出一条连线。原有间接依赖仍能在全图找到 |

在仓库根目录运行 `npm run demo` 和 `node --test tests/structure.test.mjs` 可检查解释、方向、分支、分段输入、编辑与查找。浏览器交互见 [edits.browser.test.mjs](../tests/edits.browser.test.mjs)。
