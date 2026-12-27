# Sayfig API

[构图决策与视觉编码](COMPOSITION.zh-CN.md) · [一图三问](COMPARE.zh-CN.md) · [信息理解与选图](UNDERSTAND.zh-CN.md) · [接入对话端和导出 PNG](CHAT.zh-CN.md) · [浏览功能清单](FEATURES.zh-CN.md) · [打开项目首页](../README.md)

让模型按顺序输出结构化 JSON。浏览器在 JSON 尚未完整时先显示已知字段，随后局部更新 DOM。使用 Web Component 和 Shadow DOM，支持原生页面与组件框架。服务端可单独使用主入口。

## 多组清单

`compareGroups(lists, query?)` 在没有 DOM 的环境中也能核对交集、差异和包含关系。`groupBlock({lists, id?, lens?, form?, ...})` 生成可交给画布的 `ReadingBlock`。这些函数可从 `sayfig` 或 `sayfig/chat` 导入。[对照三种构图](GROUPS.zh-CN.md) · [直接接收文字流](CHAT.zh-CN.md#从文字流里读出多组清单)

```js
import { compareGroups, groupBlock, planReading, readingBlock } from 'sayfig'

const lists = [
  { name: '网页端', entries: ['搜索', '同步', '导出', '批注', '外链预览'] },
  { name: '桌面端', entries: ['搜索', '同步', '导出', '离线阅读', '快捷键'] },
  { name: '手机端', entries: ['搜索', '同步', '批注', '离线阅读', '拍照识别'] }
]
const query = { lens: 'exactly', degree: 2 }
const data = compareGroups(lists, query)
if (data) {
  console.log(data.matches.map(i => data.items[i].name)) // 导出、批注、离线阅读
  console.log(data.items[2].positions) // [2, 2, null]
}

const block = groupBlock({ id: 'features', lists, ...query })
if (block) {
  const pair = planReading(block, {
    lens: 'pairDifference', include: ['网页端', '桌面端']
  })
  if (pair) {
    console.log(pair.summary) // 网页多列出批注和外链预览，桌面多列出离线阅读和快捷键
    const saved = readingBlock(pair, block.id)
    console.log(saved.lens, saved.degree) // pairDifference, undefined
  }
}
```

输入为 3–6 份有不同标题的完整清单。每份 1–12 个名称，组内不重复。标题最多 16 个字符，名称最多 24 个字符，合成的 `组名：名称、名称` 一行最多 160 个字符。沿用 `readList` 的文字规则，名称须含字母或汉字，允许 `C++`、`C#`、`Editor Pro` 等写法。按完整名称匹配，区分大小写。缺失项、占位符、无效条件或不兼容的画法返回 `undefined`，合法的空交集返回 `matches: []`。只有两份清单时用 [`compareLists`](#从原文到画面)。

| `GroupQuery.lens` | 条件 | 如何选取 |
| --- | --- | --- |
| `allGroups`（默认） | 无 | 所有组均列出 |
| `exactly`、`atLeast` | `degree` 默认为 2，范围从 1 到组数 | 列出该名称的组数等于或至少达到指定数目 |
| `unique`、`partial` | 无 | 仅一组列出，或至少一组列出且至少一组未列出 |
| `together`、`onlyIn` | `include` 为至少一个组名 | 指定组全部列出。前者允许其他组也列出，后者排除其他组 |
| `pairDifference` | `include` 为两个不同组名 | 只在选中两组之一列出。保留方向，其他组不限 |
| `except` | `include`、`exclude` 非空且不重叠 | 选中的组全部列出，排除的组全部未列出。其他组不限 |
| `member` | `member` 为某个原始名称 | 核对它在各组中的具体位置 |
| `membership` | 无 | 返回所有名称的归属，不预选某一个名称 |
| `containment` | 无 | 按组检查严格包含与相等，读取 `relations`，无单项命中 |
| `subsetOf`、`supersetOf` | `include` 中只写一个参照组名 | 前者找参照组完整包含的组，后者找完整包含参照组的组。都包括相等的其他组 |

`GroupComparison` 的下标从 0 开始，保留组的输入顺序和名称第一次出现的顺序。

- `lists` 保存原始清单。`items[i].members` 指向列出该名称的组。`positions[j]` 是它在第 j 组中的位置，`null` 仅表示该组未列出。
- `conditions` 是按清单顺序排列的查找条件，只在 `together`、`onlyIn` 和 `except` 提交后提供。`listed` 要求列出，`unlisted` 要求这份清单未列出，`either` 对这一组没有要求。用同一份内容对比前两组时，前两项都是 `listed`，第三项取决于问题。其他问题或预览阶段没有这个字段。
- `matches` 指向 `items`。`partitions` 把归属组合完全相同的条目放在一起，每项恰好出现一次。`ReadingPlan.selected` 指向原文行，用于定位证据。
- `relations` 列出所有无序组对。`left` 和 `right` 是清单下标。`kind` 以左组相对右组为准，可为 `subset`、`superset`、`equal`、`overlap` 或 `disjoint`。`common`、`leftOnly`、`rightOnly` 都是名称下标。
- `listMatches` 在包含关系问题下给出结果清单的下标，指定参照时排除参照组自身。其余提问用 `matches` 读取名称。
- `regions` 只在存在严格包含且无部分交叉时提供。每个区域的 `lists` 共用边界，`items` 只收最内层直接列出的名称，子区域里的名称也属于外层。

`groupBlock` 自动写入 `expectedGroups`。可选 `weave`、`seals`、有 `regions` 时的 `nest`，或用 `lens: 'source'` 看原文。`planReading(block, view, true)` 仅供预览，`groups.status` 为 `pending`，不会给出最终匹配、包含关系或摘要。完整提交后为 `ready`。`readingBlock(plan, id?)` 把已完成的读法和原文重新存成区块，只保留当前条件，忽略临时预览。需要保留 ID 时显式传入。已有应用继续使用 `readingView(plan)` 保存显示选择即可。

## 核对来源与更正

`compareSources(rows)` 在 Node.js 或浏览器里逐字比较同一事项的不同说法。`sourceBlock({ rows, ... })` 把它们变成可以播放、追问和导出图片的区块。两者均可从 `sayfig` 与 `sayfig/chat` 导入。

```js
import { compareSources, sourceBlock, planReading } from 'sayfig'

const rows = [
  { source: '官网', field: '开幕日期', value: '周五' },
  { source: '海报', field: '开幕日期', value: '周六' },
  { source: '邀请函', field: '开幕日期', value: '周五' }
]
const first = compareSources(rows)
console.log(first?.status, first?.outlier) // 'conflict', 1

const corrected = [
  ...rows,
  { source: '海报', field: '开幕日期', replaces: '周六', value: '周五' }
]
const card = sourceBlock({ rows: corrected, id: 'opening', form: 'register' })
if (card) {
  const view = planReading(card)
  console.log(view?.sources?.active) // [0, 2, 3]
  console.log(view?.sources?.links)  // [{ from: 1, to: 3 }]
}
```

- `SourceClaim` 的 `source` 是发布方或材料名称，`field` 是同一事项，`value` 是本条写法，`replaces` 是明确更正的原写法。至少两个不同来源。比较采用输入顺序和完全相同的文字。把「星期五」写成「周五」也会显示差异，调用方可以在录入前决定如何处理别名。
- `SourceComparison` 保留 `rows`、`active`、`withdrawn` 与 `links`，位置从 0 开始。`groups` 只列当前的不同写法及其行号。`status` 为 `agree` 或 `conflict`，流式计划在提交前是 `pending`。只有三处各有一条当前说法且两处相同时，才有 `outlier`。来源的多少、先后、名称均不表示可信程度。
- 同一来源明确更正才会撤下旧说法。缺少原话、跨来源更正、同一来源重复写出仍有效的相同内容、混合不同事项等无效输入会返回 `undefined`。这一接口不验证网页真实性，不推断来源的权威程度。
- `sourceBlock` 还要求原文可安全往返于材料格式，最多 12 条。`source`、`field`、`value` 与 `replaces` 为最长 24 个字符的明确短语。`lens` 可为 `agreement`（默认）、`outlier`、`withdrawn` 或 `source`。`form` 可为 `register`（对位表，含旧值最多四种写法）或 `clippings`（剪报栏）。原文视图只用 `transcript`。可省略画法自动选择。

[试读来源分歧](https://9963kk.github.io/sayfig/features/#read-sources/agreement-register-forms) · [追问和补充更正](READING.zh-CN.md#谁更正了哪一句)

## 人数和比例

有两列人数时，直接把每组基数和其中达到目标的人数交给 `sayfig`。下面的代码也能在 Node.js 运行。浏览器可从 `sayfig/chat` 引入同一组接口。

```js
import { compareRates, rateBlock, planReading } from 'sayfig'

const rows = [
  { name: '渠道甲', base: 1000, count: 60 },
  { name: '渠道乙', base: 200, count: 20 }
]
const facts = compareRates(rows)
if (facts) {
  console.log(facts.leaders.count, facts.leaders.rate) // [0] [1]
  console.log(facts.rows.map(r => r.percent))         // ['6%', '10%']
}

const block = rateBlock({ id: 'channels', kind: 'orders', rows })
if (block) {
  const plan = planReading(block, { lens: 'rate', rank: 'lowest', form: 'stems' })
  console.log(plan?.summary) // 渠道甲的转化率最低，6%。
}
```

- `compareRates(rows)` 只做计算。至少两行，去掉首尾空白后名称须非空且互不重复。`base` 和 `count` 为非负安全整数，`count ≤ base`。整组输入无效时返回 `undefined`。请确保统计时期与口径相同，且每组达成人数确实属于本组基数。
- `rows[i].rate` 在 0 到 1 之间，`percent` 为显示文本。基数为零时分别是 `null` 和 `—`。`leaders`、`lowest` 的 `base`、`count`、`rate` 给出原始数组中从 0 开始的下标，保留并列。比例按精确分数排序，显示精度不足时增加小数位或保留分数。可比记录不足两组时，该项下标为空数组。
- `rateBlock({ kind, rows, id?, lens?, rank?, form? })` 生成含逐行原文的 `reading` 区块，可交给 `message.render({ blocks: [block] })`。支持 `orders`（访问、下单）和 `attendance`（报名、到场）。限 2–12 行，名称 1–24 个字符，使用字母、汉字、数字、中点、下划线、短横线，也可在名称中使用空格或斜线。无效输入返回 `undefined`。
- `lens` 可选 `countRate`（默认）、`count`、`rate`、`base`。`rank` 可选 `highest`（默认）或 `lowest`。`form` 选 `spread`、`stems` 或省略以自动推荐。只看原文用 `lens: 'source'`，对应 `form: 'transcript'`。`planReading(block, view, true)` 仅预览，完成前不标记最高或最低。

[同题两种画法](https://9963kk.github.io/sayfig/features/#read-rates/countrate-spread-forms) · [识别和追问的边界](UNDERSTAND.zh-CN.md#同一组记录的两个答案) · [验证实际安装包](ITERATION.zh-CN.md)

## 本地读图与审美比较

从 `sayfig` 或 `sayfig/chat` 引入 `startEvaluation` 和 `evaluate`。题库由接入端提供，按任务记录两种构图和原文的阅读结果，单独征询审美偏好。试读不需要模型。查看[试读方法与接入示例](EVALUATION.zh-CN.md)或[体验十三项任务](https://9963kk.github.io/sayfig/features/#evaluation/options)。

- `startEvaluation(set, random?)` 返回顺序已确定的 `EvaluationSession`。用 `evaluate(set, session).next` 获取下一次呈现的题号和画法。
- 宿主只需追加 `{ choice, ms, reasons? }` 到 `session.responses`。再次运行 `evaluate` 会从题库重算判定，并返回 `rows`、`votes`、`measures` 和单独的 `check`。复核通过后 `recommendation` 才有值，是否采用由宿主决定。

## 从原文到画面

`reading` 读入逐条原文，适合多组归属、来源核对、人数与比例、两份清单对照、日程、短文、发言、按条件筛选、相对方位和公告更正。查看[读图指南与接入示例](READING.zh-CN.md)或在[功能清单](https://9963kk.github.io/sayfig/features/#read-options/check-gaps-doors-forms)里试用。

- `readingFromQuestion(question, answer?)` 识别受支持的中文提问。已知材料种类时可直接用 `materialBlock({subject,text})`。两者在无法核对时都会返回 `undefined`。
- `readList(text)` 解析一行具名清单，返回 `{name,entries}`。每份 1–12 个名称，按字面区分大小写，同一份内不重复。
- `compareLists([a,b])` 读取两个不同标题的原句，返回 `{lists,items}`。每项含 `name`、`group`（`first`、`both`、`second`）与 `positions`。两个位置分别是该名称在第一份和第二份中的下标，从 0 开始。未列出记作 `null`。输入不完整时两种接口均可返回 `undefined`。见[清单示例](READING.zh-CN.md#一项对应两个位置)。
- `planReading(block, view?, live?)` 给出可用重点、构图、选中行与依据。`readingView(plan)` 提取可恢复的选择。`explainReading(plan)` 给出原文概况、阅读问题、图例和推荐理由。`readingEvidence(plan, row)` 返回一条原文和与当前问题直接相关的行号。行号从 0 开始。
- `planReadingFollowUp(block, question, view?)` 处理切换读法、给一份清单增删一项、指定条目替换、修改同名活动的时段等追问。宿主负责决定是否保存为新一轮。
- 上述函数由 `sayfig` 和 `sayfig/chat` 同时导出。浏览器中可使用 `message.readings` 取每个区块的读法，调用 `message.setView(index, {reading:{lens, form}})` 切换一个区块。

## 流程、层级和关系

`sayfig` 和 `sayfig/chat` 都导出以下函数。完整用法见[构图选择和接入示例](STRUCTURE.zh-CN.md)。

| 调用 | 结果 |
| --- | --- |
| `readStructure(block, {question, live})` | 读取 `diagram`、无日期的 `steps` 或 `roadmap`、`layers`。合并 `via` 和 `edges`，返回节点、连接和可选的 `caution`。 |
| `structureLines(graph)` | 将连接写成可复制的文字，保留方向、条件和关系。 |
| `planStructure(block, options)` | 给出可用的构图、排除理由和推荐项。不适用时返回 `undefined`。`planComposition` 会调用它。 |
| `planStructureQuery(block, text, {question})` | 在当前图上查直接关系、整条分支或最短路径。成功时返回 `inspect`、`trace`、`summary` 和包含原图与说明的 `spec`。 |
| `planStructureEdit(block, request, {question})` | 接收中文指令或 `StructureEdit` 操作。成功时返回 `apply` 和新 `spec`。查询和编辑均可返回 `clarify` 或 `pass`。 |

## 对话中的本地试算

`sayfig` 与 `sayfig/chat` 都导出下列函数。接入代码见[在同一段对话里改数](CHAT.zh-CN.md#在同一段对话里改数)。

| 调用 | 结果 |
| --- | --- |
| `comparePeriods(data)` | 对齐原值、增量、增长率和最高位置。原始记录的单位和时期限制见[对照图](COMPARE.zh-CN.md)。 |
| `periodSummary(plan, first?)` | 传入成功的对照结果，得到三项摘要。`first` 可以是 `value`、`delta` 或 `growthRate`。实时预览阶段只返回空字符串。 |
| `planFollowUp(data, request)` | 在单组 3 至 12 期连续原值上判断追问。接收短句或修改列表，返回 `apply`、`clarify` 或 `pass`。由宿主决定是否加入历史、发送请求。 |

## 0.4.0 版式

从主入口导入 `CANVAS_LAYOUTS` 可获得版式的 ID、名称、图标路径与提示。给 `gen-board` 设置 `layout` 属性即可重新组合现有区块。切换版式不会修改快照、图表类型或配色，也不会中断正在写入的流。

| layout | 组织方式 |
| --- | --- |
| flow | 默认值，按原顺序连续阅读 |
| dashboard | 看板按可用宽度排成一或两列。只有一张数列图表且至少有两项有效数值时，提交后计算最大值、均值和最小值 |
| magazine | 刊头、分节、图注，2 至 12 项的数列附明细栏 |
| slides | 每组内容一页，标题与后续区块同页，按钮与前一块同页。聚焦画布或翻页栏后可以用左右方向键 |

```js
board.setAttribute('layout', 'slides');
board.addEventListener('canvas-slide', e => console.log(e.detail.index, e.detail.count));
if (board.slideCount > 1) board.goToSlide(1); // 第二页，slideIndex 从 0 开始
```

## 0.3.0 风格和图表

当前组件库内置 24 种组件，主入口导出 `CANVAS_THEMES`。在 `gen-board` 上设置 `theme` 属性即可切换外观。山岚使用 `alpine`，纸刊使用 `folio`，极夜使用 `orbit`，竞速使用 `sport`。省略属性或指定 `classic` 沿用经典样式。主题独立于画布数据，无需重新请求模型。

```js
// 使用下面骑行周报示例中的 board 和 distance 区块
board.setAttribute('theme', 'alpine');
board.patch({id:'distance', path:'/type', value:'donut'});
```

图表的每个数据项包含 `label` 和数值 `value`。可用 `items` 内联数据，也可引用已有数据集。可选字段包括 `title`、`note` 和 `unit`。兼容的数据可以在折线图、横向条形图、竖向柱图、环形图、占比条、雷达图和热力图之间切换。

| 新组件 | 数据要求 |
| --- | --- |
| 竖向柱图 `columns` | 1 至 16 项，可包含负数 |
| 环形图 `donut`、占比条 `segments` | 2 至 8 项非负数，合计为零时不显示占比 |
| 雷达图 `radar` | 3 至 8 项非负数，可用正数 `max` 指定统一刻度上限，最高值超过上限时自动扩展 |
| 热力图 `heatmap` | 1 至 84 项，每行 7 格 |
| 目标进度 `progress` | 1 至 10 项，数值非负，每项还需正数 `target` |
| 路线图 `roadmap` | 2 至 6 个阶段，每项含 `title`，可选 `when` 和 `detail` |

## 0.2.0 连续编辑

打开源码包根目录的 `demo/offline.html` 可在离线状态体验换图、只改标题、筛选周末、失败回滚与撤销重做。安装包保留原来的主入口和 `/element` 子路径。无需安装运行时依赖。

### 为每块设置稳定 ID

```ts
import 'sayfig/element';
import { BoardHistory, materializePage } from 'sayfig';

const board = document.querySelector('gen-board')!;
const history = new BoardHistory(30);
const items = [12, 18, 9, 23, 15, 28, 21].map((value, i) => ({
  label: '周' + '一二三四五六日'[i], value
}));

board.update({
  title: '骑行周报',
  datasets: { ride: { items, unit: 'km' } },
  blocks: [
    { id: 'total', type: 'hero', title: '总里程', value: 126, unit: 'km' },
    { id: 'distance', type: 'trend', dataRef: 'ride' }
  ]
}, { final: true });
history.record(board.snapshot!);

// 换图只发类型，原数据、单位和排序保留
history.record(board.patch({id:'distance', path:'/type', value:'chart'}).spec);
history.record(board.patch({id:'total', path:'/title', value:'累计里程'}).spec);

// 第三方渲染器只接受内联 items 时可以展开快照
const inline = materializePage(board.snapshot!);
```

有 ID 的块能在排序后继续修改。ID 可选，提供时必须是页内唯一的非空字符串，最多 128 个字符。旧版没有 ID 的页面仍可用 `keep` 和 `replace`。

### 数据与视图

- `datasets` 以名称保存数据，每项包含 `items` 对象数组和可选 `unit`。只有 schema 声明了相应字段的组件才能绑定。绑定后，同一块不能再次提供已绑定字段。
- `mode: "new"` 从新数据开始。`update` 与 `patch` 继承当前页数据，按名称整体替换传入的数据集。切换到另一个已存在的数据集可对已绑定块修改 `/dataRef`。
- 旧版的内联 `items` 也能直接改 `/type`。在旧版 update 模式下，以上七类图表之间的 `replace` 省略 `items`、`dataRef` 时会沿用原数据与单位。未指定新 ID 时继承原 ID。
- 切换类型时先校验兼容性。折线图接受 2 至 16 个点，横向条形图接受 1 至 10 个点。超过目标组件容量会拒绝此次换图并保留原图。多个组件共用数据时，新数据需要同时符合所有相关组件的要求。
- `pageText` 会把 ID、类型和数据引用放在块的开头，附上数据集名称、数量和单位。需要重新计算时，应用应另行提供真实数据或可调用的计算工具。

### 模型、SSE 和失败处理

模型可在 `presenterPrompt()` 下输出下列对象。把 JSON 增量发给 `board.begin()` 返回的流即可。已有完整对象时也可以调用 `board.update(input, {final:true})`。服务端可调用 `resolvePage(input, current)` 获得完整页面。

```json
{"mode":"patch","patches":[{"id":"distance","path":"/type","value":"chart"}]}
```

路径以区块为根，支持已声明字段和现有数组下标，例如内联卡片列表的 `/items/1/title`。支持新增 schema 中已有的可选字段。修改整组内联条目可替换 `/items`。禁止修改根 ID、创建中间对象、访问原型属性或越界下标。新增、删除和排序区块用 `update`。

| 输入 | 提交行为 |
| --- | --- |
| `patch` 或 `board.patch(...changes)` | 按顺序应用一批修改，最终一起校验。失败抛错，整批回滚 |
| `update` 中的 `replace` 无效 | 保留对应旧块并在 `warnings` 中说明，合法的其他块仍可提交 |
| 共享数据导致 `keep` 的区块失效、引用不存在的旧序号、ID 重复 | 拒绝本轮更新，保留已提交页面 |
| 新增的块缺少必填字段 | 返回警告并忽略该块。整页没有有效块时抛错 |
| 取消或断流 | 停止预览，回到最近一次成功提交 |

工具调用方式可在已有页面时注册 `makePatchTool(current)`。默认名称为 `canvas_patch`，参数是 `{patches, datasets?}`，也可单独传 `{datasets}`。调用 `tool.run(args)` 返回通过校验的完整快照。工具本身不会写入页面或保存状态。选择原始指令或完整快照提交一次即可。

### 同时改数据和摘要

```ts
const weekend = items.slice(5);
const next = board.update({
  mode: 'patch',
  datasets: { ride: { items: weekend, unit: 'km' } },
  patches: [{ id:'total', path:'/value', value: weekend.reduce((n, x) => n + x.value, 0) }]
}, { final:true });
if (next) history.record(next.spec);
```

示例由应用完成筛选和求和，画布负责一次提交摘要和图表。业务计算、数据查询、表单提交和跨端同步由接入方实现。

### 撤销、重做与恢复

```ts
const previous = history.undo();
if (previous) board.update(previous, {final:true});

const json = JSON.stringify(history); // 由应用保存
const restored = new BoardHistory(30);
const current = restored.restore(JSON.parse(json));
if (current) board.update(current, {final:true});
const redo = restored.redo();
if (redo) board.update(redo, {final:true});
```

`BoardHistory` 是可选的独立记录器。每次成功提交后调用 `record`。撤销、重做和 `checkout(index)` 的结果直接送给画布即可，索引从 0 开始。记录器默认保留最近 30 版，回退后创建新版本将替换后续分支。库不会访问浏览器存储。离线演示使用当前标签页的 sessionStorage，禁用时仅在内存里保留。跨设备持久化与并发冲突由应用负责。

### 本地验证

独立源码包使用 Node 22，运行 `npm ci`、`npm test`。浏览器测试使用本机 Chromium 或 Chrome，可设置 `CHROME_PATH`。只构建包运行 `npm run build`，重新生成演示运行 `node demo/build.mjs`。

## 从一段 JSON 开始

先在页面放置 `<gen-board></gen-board>`。在浏览器模块中运行以下代码。

```ts
import 'sayfig/element';

const board = document.querySelector('gen-board')!;
const stream = board.begin();
stream.write('{"title":"周报","blocks":[{"type":"text","text":"已完');
stream.flush();  // 立即显示「已完」。真实流通常不需要手动刷新
stream.write('成 3 项"}]}');
const page = stream.finish();
console.log(page?.spec, page?.warnings);
```

每次 `write` 只传**新增字符串**。同一帧的多个片段会合并处理。预览解析器每帧检查当前 JSON 前缀，按块比较并更新 DOM。已解析为对象的输入可直接传给 `board.update(partial)`，最后调用 `board.update(fullSpec, { final: true })`。两条接入路径选一条。

| 操作 | 效果 |
| --- | --- |
| `board.begin({signal, maxChars})` | 开始一轮，自动取消旧流。默认上限 262144 个 UTF-16 单元 |
| `stream.finish(output?)` | 默认严格解析已收齐的 JSON。传入完整对象时以该对象为准。返回页面与警告，跳过或已关闭时返回 null |
| `stream.cancel()` | 停止预览并恢复上次提交结果，已关闭的流忽略迟到的片段 |
| `stream.retry()` | 清空当前输入，沿用同一个已提交页面作为基准 |
| `board.snapshot` | 最近完整页面的副本，可序列化。可交给 BoardHistory 记录 |
| `board.reset()` | 取消当前流，并清空画布和基准页 |

## 连接 SSE 接口

后端在应用内负责认证与模型选择。示例中的 `/api/gen` 由应用后端提供。服务端按 SSE 格式发送 `event: delta` 和 `data: {"d":"..."}`，可发 `retry` 重试，最后发 `done` 和 `{"output":{...}}`。每个事件后有空行。

```ts
import 'sayfig/element';
import { consumeSSE, pageText } from 'sayfig';

const board = document.querySelector('gen-board')!;
const ac = new AbortController();
const stream = board.begin({ signal: ac.signal });
const current = board.snapshot;
try {
  const response = await fetch('/api/gen', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      task: 'present', stream: true,
      input: {
        question: '本周骑行多少公里？', answer: '126 公里',
        evidence: '本周 7 天合计 126 公里',
        ...(current ? { current: pageText(current) } : {})
      }
    }),
    signal: ac.signal
  });
  await consumeSSE(response, stream);
} catch (error) {
  stream.cancel();
  if (!ac.signal.aborted) throw error;
}
```

同一方法也支持 Chat Completions 的 SSE 正文，预期 `choices[0].delta.content` 是 JSON 片段，最后为 `[DONE]`。若页面数据来自工具调用，使用 `consumeSSE(response, stream, { toolIndex: 0 })` 仅接收指定下标的函数参数。应用负责先确认工具名。模型普通散文、Markdown 代码围栏、多个对象连写都不会被当成完整画布。中途断流、解析失败或全部块无效会恢复已提交页并抛出异常。

## 模型侧约定

从主入口导入 `presenterPrompt()`，在服务端作为专用排版调用的系统提示词。用 `pageText(spec)` 传入带编号的当前页，`evidenceText(items)` 整理这轮工具返回的资料。按顺序输出 mode、title、blocks，块内先写 type。下面说明完整页面和按序号重排的调用方式。按 ID 编辑的契约见上文。

数值块可用 `measure` 标明输入已有的量，用 `relation` 标明各条记录的关系。两项的取值均列在 `makeGenTool().inputSchema` 中。例如，两个渠道的转化率分别是 40% 和 60%，各自的分母是该渠道的访问量。传入 `measure:'rate', relation:'categories'` 后，即使数值刚好合计 100%，也不会将它们画成整体份额。使用 `replace` 切换图型且沿用同一组记录时，原单位、口径和关系随数据保留。更换数据时请在新块中提供相应标记。详见[比较口径和来源行](UNDERSTAND.zh-CN.md)。

- 独立排版采用 `{"mode":"new","title":"周报","blocks":[...]}`，单页最多 10 个块。下次可输出 `{"mode":"update","blocks":[{"keep":0},{"replace":1,"type":"text","text":"已更新"}]}`。字段编号从 0 开始，数组是最终顺序，未列出的旧块会删除。`{"skip":true}` 保持原页。块可带唯一且稳定的字符串 id，帮助重排时保留节点。
- 在现有 Agent 中注册完整页面工具可使用 `const tool = makeGenTool()`。将 `{type:'function',function:{name:tool.name,description:tool.description,parameters:tool.inputSchema}}` 交给 Chat Completions。参数生成时把对应的增量交给画布，结束后调用 `tool.run(tool.normalize!(args))` 做工具级校验并返回摘要。这个工具只接受完整 blocks。按 ID 编辑可另行注册 canvas_patch。

新建内联块时可以把完整的数字字符串转成数值。记录过多时保留原值、标签、顺序和单位，尝试改用能容纳全部记录的图形。例如 17 项柱状图改成热力图。气温占比、缺期折线等也会尝试改用离散比较。检查返回值中的 `adjustments` 可知原图型、替代图型、输入块序号和原因。无法完整展示时，`warnings` 列出被忽略的无效块。没有任何有效块时抛出异常。已有图形的 `replace` 和 `patch` 继续遵循上面的回滚规则。

模型的几种常见写法会按原意读取，不会因此丢掉整块：

- 一张图里用 `series` 写了几组数，例如一周的最高和最低气温 `{"type":"trend","unit":"℃","series":[{"label":"最高气温","items":[…]},{"label":"最低气温","items":[…]}]}`。每组数画成一张图，组名写进说明或标题，各组可以有自己的 `unit`。组里的记录也可以叫 `points` 或 `data`。适用于 `trend`、`columns`、`chart` 和 `heatmap`。有一组没有记录，或拆开后整页超过 10 块时，仍按原样拒收，不会只画其中几组。原块的 `id` 留给第一张图。
- `timeline`、`steps` 和 `roadmap` 的条目没有 `title` 而写了 `label` 时，把 `label` 当作标题。
- 新建的 `timeline` 超过 12 项、不超过 24 项时，分成前后两块，条目和顺序不变，原块的 `id` 留给第一块。页面放不下第二块，或超过 24 项时仍然拒收。步骤在每一块里都从 1 开始编号，所以 `steps` 不这样续接。

接入方希望拒绝所有不合适的图形时，先执行 `validateSpec(spec, {strict:true})`。它会同时检查组件字段、数据绑定、时间顺序、份额和单位约束。对于同一组数据上的多个问题，见[计算与选图](UNDERSTAND.zh-CN.md)。

## 内置组件

| 类型 | 主要字段 |
| --- | --- |
| hero | title、value、unit、kicker、text |
| heading、text、callout | text，可给 callout 指定 tone |
| stats、trend、chart、columns、donut、segments、radar、heatmap | items，每项有 label 和数值 value，可带 unit |
| progress | items，每项有 label、value 和 target |
| roadmap | items，每项有 title，可带 when、detail |
| compare | columns、rows，每行有 label 和 values |
| timeline、steps | items，每项有 title、detail，时间线还要 when |
| cards | items，每项有 title，可带 subtitle、body、tag、link |
| diagram | nodes 与可选的 edges、direction 和分组。structure 取 flow、tree 或 network。节点的 via 可声明入边，directed 为 false 表示对等联系 |
| reading | subject、items（每项含 text）。可选 lens、form、motif、emphasis、anchor。options 另需 requirements |
| layers | layers，每层有 name、items |
| svg | svg 和可选 caption，浏览器按基础图形和属性白名单过滤 |
| quote | text、source、link |
| actions | items，每项有 label 以及 ask 或 open |

详细字段约束见导出的 `COMPONENTS` 中每一项的 schema。自定义组件用 `registerComponent({ type, usage, schema, render })`，在服务端生成工具或提示词前、在前端绘制前分别注册。自定义 render 是受信任的应用代码。渲染模型文本使用 `ctx.esc`，绝对不要直接拼接未经处理的 HTML。

## 事件与外观

`genui-ask` 事件带 `detail.q`，`genui-open` 带 `detail.path`。应用自行决定如何处理追问与站内导航。外部 HTTP(S) 链接在新窗口打开。将 `data-genui-scroll` 放在可滚动的祖先上，用户向上翻阅时会停止自动跟随。

```css
gen-board {
  --btn: #265adf;
  --board-padding: 24px;
  --board-gap: 20px;
}
```

默认颜色跟随系统深浅色，不看宿主页面的背景。宿主页面固定为浅色或深色时，用 `scheme` 固定成同一套，下拉菜单和导出的 PNG 也随之固定。省略属性或写 `auto` 时仍跟随系统。

```html
<gen-board scheme="light"></gen-board>
```

也可以用宿主的 CSS 变量逐项改色，写了的变量始终优先，没写的仍取当前这套默认颜色。山岚、纸刊、极夜和竞速四种主题自带配色，不受 `scheme` 和下列变量影响。

| 变量 | 用在哪里 |
| --- | --- |
| `--fg`、`--fg-2`、`--fg-3` | 主要、次要和更淡的文字 |
| `--bg` | 菜单和按钮的底色、导出图片的背景 |
| `--tile`、`--tile-hover` | 数字和卡片的底色，以及指针移上去时的底色 |
| `--line` | 分隔线和边框 |
| `--btn`、`--link` | 图形的强调色、链接 |
| `--mono-bg`、`--mono-fg` | 步骤序号和翻页按钮的底色与文字 |

在 React 等框架中，通过 ref 调用元素方法。SSR 项目在客户端挂载阶段导入 `sayfig/element`，卸载时取消请求。
