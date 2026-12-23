# 该画什么，什么时候保留文字？

[换个问法试试](https://9963kk.github.io/sayfig/features/#understand) · [接入对话](CHAT.zh-CN.md) · [API 手册](API.zh-CN.md)

一家面包店记录了半年的销量。问「哪一个月卖得最多」，我们想一眼看见最高的那根柱子。问「从三月起销量怎样变化」，视线会跟着相邻的点走。问「一共卖了几个」，一个准确的数字就足够了。

`understand` 根据问题和一组完整记录，返回展示建议、数据出处和原因。它可以在 Node.js 或浏览器里独立运行，不需要模型密钥。在线对话由模型给出记录，客户端可以在收到相邻两期之后逐步画出变化。完整的纯文字回答也可以在本地补图。

## 画之前，先核对这张图要回答什么

把下面三行直接粘到[对话](https://9963kk.github.io/sayfig/)里。输入框会列出能用这份排期核对的问题。点一个问题只会补入草稿。展开「按原文绘制」可先看依据。

```text
需求评审 09:00–10:00 在松厅。
接口联调 09:20–10:20 在竹厅。
版本复盘 09:45–10:30 在松厅。
```

问「哪些会议同时进行」时，三场都要看。问「哪两场同时使用同一间会议室」时，只有需求评审和版本复盘在松厅重叠 15 分钟。问「松厅能坐得下吗」时，排期里缺少人数和可容纳人数。可以[对照看两个问题](https://9963kk.github.io/sayfig/features/#read-schedule/meeting-venue-overprint-pair)。

```js
import { understand } from 'sayfig'

function preview(question) {
  const d = understand({ question })
  if (d.action === 'render') {
    // 需要预览时可以先展示问题和依据，绘制时复用同一份 block。
    return { question: d.goal.question, evidence: d.goal.evidence, block: d.block }
  }
  return { reason: d.reason, prompts: d.prompts ?? [] }
}
```

每个 `render` 决定提供 `goal.label`、`goal.question` 和 `goal.evidence`。`reason` 还可以包含实际计算结果。比较数量时可由 `analysis.points` 回到原始记录。阅读文字时用 `reading.selected` 核对选中的原文行。关系图若识别出具体的分支、归属或直接联系，`trace` 记录应当突出显示的节点 ID 和连线下标。切换艺术风格时沿用这些依据。

没有明确问题时，能可靠读出的日程、双清单、公告更正、方位和多方发言可以返回 `prompts`。有选项但没说必要条件时，先提示补充条件。普通散文保持原文。宿主主动调用 `materialBlock` 构建图形时仍可指定默认重点。

## 同样是两组，指的是哪两组

把网页、手机、桌面三份功能清单交给 `understand({question})`。只贴清单时，先给出几种可问的问题。补上提问后，`decision.intent` 为 `groups`，具体问题在 `decision.reading.groups.query` 里。[试一份真实输入](https://9963kk.github.io/sayfig/features/#read-groups/exactly-seals-forms)

| 提问 | 先确定什么 | 换一条记录能否改变答案 |
| --- | --- | --- |
| 哪些功能恰好出现在两端 | 出现次数按不同组计，每项只数一次 | 手机也列出导出后，它离开结果。问「至少两端」时仍保留 |
| 网页和桌面都列出了什么 | 只要求指定的两端出现 | 改手机端不会影响结果。若提问是「仅网页和桌面」，手机端就会影响 |
| 网页和桌面有什么不同 | 在这两组各找一遍多列的项 | 第三端保持可见，但不参与这一判断 |
| 这个版本包含哪几个版本 | 必须逐项检查，方向由参照组决定 | 加一项可能把严格包含变成部分相交，画面也须跟着改变 |

问归属时可以直接查一个完整名称，也可以问「每一项分别属于哪些组」。问「导出在哪两端」时还会核对组数。如果实际有三组，就先说明与前提不符。清单名、名称或方向不明确时不替用户猜。前端收到的逐行文字须完整，支持的格式和限制见[多组清单](API.zh-CN.md#多组清单)。

组名恰好是一组、二组、三组时，问「三组的交集」会比较全部三份清单。要单指一份，可以写成 `「三组」独有的有哪些？`。按输入顺序指定时可以用「第一组和第三组的交集」。如果清单名也写成了序号，且序号与输入顺序冲突，需要给组名加引号。

## 三份材料写着两个不同的日期

官网和邀请函写着周五，海报写着周六。问「哪份材料写的开幕日期和其他两份不一样」，取海报这一行。问「现在能确定开幕日期吗」，保留全部三行并指出分歧。问「哪个来源最权威」，这些记录本身不够回答。

只有海报明确写出「从周六改为周五」，原来的周六才会标为已更正。若补充的原话只是「海报写周五」，两条说法都要保留。由接入端提供结构化材料时，见 [`compareSources`](API.zh-CN.md#核对来源与更正)。要试自然语言识别，可[复制原文和问题](READING.zh-CN.md#谁更正了哪一句)。

## 同一组记录的两个答案

```text
渠道甲：1000 人访问，60 人下单。
渠道乙：200 人访问，20 人下单。
哪个渠道表现更好？
```

| 改动最后一句 | 预期判断 | 如何核对 |
| --- | --- | --- |
| 谁的下单人数最多 | 渠道甲 | 60 人与 20 人 |
| 谁的转化率最高 | 渠道乙 | 60 ÷ 1000 与 20 ÷ 200 |
| 谁的转化率最低 | 渠道甲 | 比较方向反过来，分母保留 |
| 哪个渠道表现更好 | 两项对照 | 分开说谁的下单人数多、谁的转化率高，不替读者决定权重 |
| 哪个渠道更赚钱 | 追问 | 还需要收入和成本 |
| 乙为什么转化率高 | 保留文字 | 这两组观察不足以说明原因 |
| 去掉问题 | 提供问题选项 | 在比较基数、人数或比例之前先确认重点 |

识别范围限有明确组名、人数和事件的记录，支持访问与下单、报名与到场两种配对。访问次数、订单笔数、近似人数、额外一组不完整数据以及混用事件都不能直接套用。使用方要先核对同一时期、同一人群，特别是每组的分子是否来自对应分母。可直接使用[结构化输入](API.zh-CN.md#人数和比例)。

比较渠道时，若名称中明确出现不同的统计时期，例如「上月渠道甲」和「本月渠道乙」，先请读者统一时期。只写了一边也会询问另一边。按月份本身分组、不同日期的活动和同一渠道的两期记录仍可以逐组比较。遇到合计行先拆分。规则只核对常见的明确标签，不推测未标明的时间和人群。直接传结构化数据时，由调用方决定哪些组可比。

`planAnswer` 收到明确原文时，会在展示层合并相同分组的相关图表，用原始人数计算，保留对应区块 ID、正文和其他指标。遇到差异请核对文字说明，模型原答不改写。已明确指定区块或主动修改的内容沿用宿主选择。换构图、换重点、修改单项人数都可以在本地执行。

## 先确定要比较的量

| 问题 | 口径 `metric` | 参与比较的数值 | 最高值 |
| --- | --- | --- | --- |
| 哪个月卖得最多？ | `value` | 126、165、148、192、205、236 | 六月 236 个 |
| 哪个月的销量增量最大？ | `delta` | 39、−17、44、13、31 | 四月多卖 44 个 |
| 哪个月增长率最高？ | `growthRate` | 30.95%、−10.30%、29.73%、6.77%、15.12% | 二月约 30.95% |

首期没有上期记录。增长率用相邻增量除以上期原值，比较时保留计算精度，最后才缩短图上的标签。把三月的 148 改为 168，四月的增量会变成 24，二月的 39 就成为最大增量。[动手试试](https://9963kk.github.io/sayfig/features/#understand)。

```js
import { understand, calculateMetric } from 'sayfig'

const data = {
  unit: '个',
  items: [126, 165, 148, 192, 205, 236].map((value, i) => ({
    label: (i + 1) + '月', value
  }))
}
const result = understand({ question: '哪个月增量最大？', data })
if (result.analysis) {
  const { points, highest } = result.analysis
  console.log(highest.map(i => points[i])) // 4月、44、原始行 [2, 3]
}
const check = calculateMetric(data, 'growthRate')
if (!check.ok) console.warn(check.reason)
```

应用已经知道比较口径时，可以给 `understand` 传入可选的 `metric`，或者直接使用 `calculateMetric(data, metric)`。后者成功时返回 `{ok:true, analysis}`，失败时返回 `{ok:false, reason}`。两个入口使用同一个计算函数。

- `data.measure` 描述输入中已有的数值。`value` 表示原值，`rate` 表示转化率等独立比率，`delta` 和 `growthRate` 表示已算好的增量和增长率。已算好的数值不再重复求差、求比。百分数按 20 表示 20%。
- `analysis.input` 和 `inputUnit` 保存原始记录和共同单位。`points[i].rows` 是来源行在 `input` 中从零开始的下标。`highest`、`lowest` 是结果点在 `points` 中的下标数组，保留全部并列项。
- 用户明确问「原值、增量和增长率分别在哪一期最高」时，`comparison.highest` 分别给出三项在原记录中的下标。为避免把三个答案标成一个最高点，图上保留原值，表格分别强调对应的格子。「增长最快」仍会请读者选择增量或增长率。
- `displayedMetric` 表示图上展示的量。问「画出销量走势，哪个月增长最多」时，图上仍是六个月原值，`analysis.metric` 为 `delta`，解释来自五次相邻变化。[在原始曲线上找增长最多的月份](https://9963kk.github.io/sayfig/features/#understand/change)。
- 问「增长最快」时，`action` 为 `clarify`，`choices` 给出 `delta` 和 `growthRate`。传入用户选中的 `metric` 即可重算，不需要再请求模型。
- 比率从 20% 升至 25%，相差 5 个百分点，相对增长 25%。基期为零、为负或缺期时停止统一计算增长率。月份序列不会拿上个月冒充去年同期。计算以输入顺序为准，未标时间的记录需要明确声明 `relation:'ordered'`。
- 指定两个时期时，可用 `calculateMetric(data, 'delta', {from:'3月', to:'6月'})` 或给 `understand`、消息的 `context` 传入 `interval: {from:'3月', to:'6月'}`。只取指定两条原值，不会把中间的缺失记录当成零。输入顺序相反会改变差值符号和增长率的基期。
- `focus` 表示标记规则。最高、最低、全部负数、全部正数、持平和不标重点分别对应 `highest`、`lowest`、`negative`、`positive`、`zero` 和 `none`。最小跌幅 `smallestDrop` 只比较负值，最小涨幅 `smallestRise` 只比较正值。
- `selected` 是本次问题应标出的 `analysis.points` 下标，可能有多个，也可能为空。问「哪个月跌幅最小」时，−20%、−2.5%、0%、4% 对应的下标为 `[1]`。要在原始走势上标出变化时，`block.focusRows` 指向各次变化的终点行。四月的增量为 44 个，对应 `selected:[2]`，来源行是 `[2,3]`，原图标记 `focusRows:[3]`。

## 从一段文字开始

```js
import { understand } from 'sayfig'

const decision = understand({
  question: '上半年销量走势如何？',
  answer: '1月 126 个，2月 165 个，3月 148 个，4月 192 个，5月 205 个，6月 236 个。'
})
console.log(decision.action, decision.intent, decision.source, decision.reason)
// render  trend  answer  要看相邻记录如何变化，按顺序连接各个数值。
```

| action | 含义 | 接入方可以做什么 |
| --- | --- | --- |
| `render` | 有足够的信息画出一块图形 | 将 `block` 交给 `message.render({blocks:[decision.block]})` |
| `text` | 直接阅读适合当前问题，或用户要求文字 | 保留原文 |
| `clarify` | 缺记录、单位不明或关系有冲突 | 使用 `reason` 指出缺口，保留输入供核对 |

`source` 的值为 `question`、`answer`、`data` 或 `none`，说明判断使用了哪部分内容。它不能证明信息真实。只对最终结果调用一次，避免把还在传输的记录当作完整数据。原有对话包含图形、解析错误或部分失败时，建议跳过补图。

## 优先交付原始记录

若数据库或工具已经提供数值，直接传 `data`，这组记录优先于文本提取。可用 `relation` 表示有序序列 `ordered`、可比较类别 `categories`、同一整体的组成 `parts` 或独立指标 `metrics`。每条记录保留自己的标签、数值和可选的单位、目标值。

```js
import { mountMessage, understand } from 'sayfig/chat'

const result = understand({
  question: '哪组的阅读进度更接近目标？',
  data: { unit: '页', items: [
    { label: '甲组', value: 36, target: 60 },
    { label: '乙组', value: 42, target: 84 }
  ] }
})

if (result.action === 'render') {
  const message = mountMessage(document.querySelector('#visual'))
  message.render({ blocks: [result.block] })
}
```

免构建页面可以使用全局方法 `Sayfig.understand`。只在渲染时选择艺术风格。切换画法无需重新提取数据。

## 识别范围

| 输入线索 | 判断依据 |
| --- | --- |
| 标签和值、简单两列 Markdown 表格、CSV 或制表符分隔的两列数据 | 每行都必须能完整读取，混合单位分开显示 |
| 月份、星期、季度、年份、连续日期或已声明的有序数据 | 看变化用折线，超过 16 项可用热力图。缺期不自动补零 |
| 比高低、看排名 | 数值从同一基线出发，保留输入顺序。17 至 84 项用热力图，更多记录需先分组 |
| 看构成、看份额 | 同一整体才能计算，合计行、负数、温度、独立转化率等会阻止补画占比图 |
| 明确目标和实际值 | 用进度条，缺目标时不猜测分母 |
| 连续编号的步骤、年份对应的事件 | 分别保留为步骤、时间线 |
| 箭头、明确的步骤先后与条件 | 读取 `flow`，条件附在对应的边上，返工保留去向 |
| 下设、分组与逐层缩进 | 读取 `tree`。有环、多重归属的结构化输入按关系处理 |
| 有方向的传递、依赖与对等协作 | 使用 `network`，只有对等关系使用 `directed: false` |

[流程、层级与关系](STRUCTURE.zh-CN.md)介绍语义核对、实时生成与沿图追问。本地可以从明确提问中补图。只给了名称或没有说明联系时，交给模型澄清。

本地解析以中文和常见标记为主，每次识别一组数据。支持的单位和格式见 [提取规则](../src/facts.ts)。复杂长文、带引号的 CSV、多个数值列、跨轮指代、正则无法识别的单位和隐含关系，建议由上游传入明确的记录或完整画布。规则不执行求和、事实核验、单位换算或联网查询。不同来源的记录冲突时保留原文，避免自行拼接。即使标签和单位一致，也要由业务方确认数据能否相加和整体范围是否完整。

[技术决策与验证](DECISIONS.zh-CN.md) · [研究与复现实验](RESEARCH.zh-CN.md) · [判断示例和反例](../tests/metrics.test.mjs) · [查看实现](../src/understand.ts)
