# 该画什么，什么时候保留文字？

[换个问法试试](https://9963kk.github.io/sayfig/understand/) · [接入对话](CHAT.zh-CN.md) · [API 手册](API.zh-CN.md)

一家面包店记录了半年的销量。问「哪一个月卖得最多」，我们想一眼看见最高的那根柱子。问「从三月起销量怎样变化」，视线会跟着相邻的点走。问「一共卖了几个」，一个准确的数字就足够了。

`understand` 根据问题和一组完整记录，返回展示建议、数据出处和原因。它可以在 Node.js 或浏览器里独立运行，不需要模型密钥。在线对话先由模型处理自然语言和上下文。已有图形照常流式绘制，只有完整的纯文字回答才会尝试在本地补一张图。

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

## 第一版的识别范围

| 输入线索 | 判断依据 |
| --- | --- |
| 标签和值、简单两列 Markdown 表格、CSV 或制表符分隔的两列数据 | 每行都必须能完整读取，混合单位分开显示 |
| 月份、星期、季度、年份、连续日期或已声明的有序数据 | 看变化用折线，超过 16 项可用热力图。缺期不自动补零 |
| 比高低、看排名 | 数值从同一基线出发，保留输入顺序，不擅自排序 |
| 看构成、看份额 | 同一整体才能计算，合计行、负数、温度、独立转化率等会阻止补画占比图 |
| 明确目标和实际值 | 用进度条，缺目标时不猜测分母 |
| 连续编号的步骤、年份对应的事件、单条箭头链 | 分别用步骤、时间线、流程图，复杂分支交给模型或应用提供节点和边 |

本地解析以中文和常见标记为主，每次识别一组数据。支持的单位和格式见 [提取规则](../src/facts.ts)。复杂长文、带引号的 CSV、多个数值列、跨轮指代、正则无法识别的单位和隐含关系，建议由上游传入明确的记录或完整画布。规则不执行求和、事实核验、单位换算或联网查询。不同来源的记录冲突时保留原文，避免自行拼接。即使标签和单位一致，也要由业务方确认数据能否相加和整体范围是否完整。

[技术决策与验证](DECISIONS.zh-CN.md) · [判断示例和反例](../tests/understand.test.mjs) · [查看实现](../src/understand.ts)
