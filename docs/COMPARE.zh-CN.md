# 哪一个月表现最好？

[先隐去数字](https://9963kk.github.io/sayfig/features/#period-comparison/coffee-blind) · [带数字读图](https://9963kk.github.io/sayfig/features/#period-comparison/coffee) · [换一组差距更小的数据](https://9963kk.github.io/sayfig/features/#period-comparison/bakery) · [回到六种构图](COMPOSITION.zh-CN.md)

一家咖啡摊，六个月分别卖出 40、72、80、124、110、148 杯咖啡。先沿山脊找出最高的位置，再看向上伸得最远的织带，最后找最高的圆点。这三个位置落在不同的月份。

[![一图三问。六月的销量最高，四月的增量最大，二月的增长率最高。右侧把一月和三月换算成相同的起点。](period-comparison.png)](https://9963kk.github.io/sayfig/features/#period-comparison/coffee)

| 想知道什么 | 从哪里看 | 这组示例的答案 |
| --- | --- | --- |
| 哪个月卖得最多 | 沿山脊看同一条线上的圆点。山的高度表示相对高低，不用面积估算倍数 | 六月，148 杯 |
| 哪个月比上月多卖得最多 | 从零线出发，向上的织带是增加，向下的是减少。长度表示相差多少杯 | 四月，124 − 80 = 44 杯 |
| 哪个月相对上月增长最快 | 从零线比较圆点的位置。越高代表增长率越高 | 二月，32 ÷ 40 = 80% |

## 为什么二月多卖得少，增速反而快

选择「实际数量」。一月卖了 40 杯，二月多卖了 32 杯。三月卖了 80 杯，四月多卖了 44 杯。两根横条用同一把尺，四月多出的金色部分更长。

点击「上期都按 100 算」。让两段深绿色一样长，把每增加一杯换算成相对于上期的比例。二月从 100 到 180，四月从 100 到 155，金色部分的长短调换了。点击月份可以自己选两期。减少时红色斜纹表示减去的部分，白线标出变化前的位置。

试着把三月的 80 改成 65。三月和四月都要重算，其他月份的增量和增长率不变。四月变成多卖 59 杯，增长约 90.77%，于是两行的最高点都落在四月。六月的销量依旧最高。

## 为什么把三行画在一起

[Gleicher 等人的视觉比较研究](https://graphics.cs.wisc.edu/Papers/2011/GAWJHR11/)讨论了并置、叠加和显式编码差异三种做法。这里用并置保留各行自己的量纲，用织带直接画出相邻月份的差值。沿一列往下看就是同一个月，第一列没有上期，下面两行留空。

[Heer 和 Shneiderman 对交互分析的归纳](https://idl.uw.edu/papers/interactive-dynamics)启发了选取和联动。点击一个月，或用左右键移动选框，上方会同时标出本期和上期，下方给出算式。按 Escape 清除选框。聊天里的对照图读取当前图形的原始记录，不重新发起模型请求。

[面包店示例](https://9963kk.github.io/sayfig/features/#period-comparison/bakery)更难。把上期都按 100 算后，二月增长约 30.95%，四月约 29.73%。两者相差约 1.22 个百分点，在一条宽 300 像素的参考尺上只差约 2.8 像素。此时保留原来的两条横条，另外画一条标出 29% 到 32% 的局部刻度。圆点只用来辨别近处的位置。

首版在差距不足共用刻度跨度的 4% 时尝试放大，且要求放大后两点有足够间距。这个门槛是画面设计的取舍。图形能否让人读得更快、更准，还要单独测量。[Heer 和 Bostock 的图形感知实验](https://idl.uw.edu/papers/crowdsourcing-graphical-perception)介绍了如何用读图任务检验人的判断。这里还没有收集使用者的试验结果。

## 什么时候画，什么时候留空

- 只比较同一指标、同一单位的非负原值。核心函数接收 2 至 12 期，聊天按钮要求至少 3 期，这样才有两次变化可以比较。不能把增长率再当销量计算一次。
- 对可识别的时间标签检查顺序和缺期。调用方使用自定义标签时，可用 `relation: 'ordered'` 明确顺序，并负责确认各期等间隔。不会自动填补缺失数据。
- [基期为零](https://9963kk.github.io/sayfig/features/#period-comparison/zero)时保留原值和增量，整行增长率暂不排名。已有的百分比、摄氏温度、负值、不同单位的指标保留原图。
- 播放时只计算实际收到的前缀。已知日期可以先留出空位，未来数据不决定当前纵轴。随着记录增加，纵轴可以调整。全部到齐后再确定最高点，并列时全部标出。播放是本地示例，实际对话由输入和网络分片驱动。
- 盲读会隐去数值、最高点标记及可能提前给出答案的模型标题，保留日期、零线和单位。对照区默认选用固定的两个时期。试读中出现的图只在本机绘制。

## 在聊天里试算

在最近一轮只有一组符合条件的记录时，打开「功能清单」就能在四项体验里沿用这些原值。读者也可以直接点图下的「一图三问」。调整输入框只影响本地对照。点「保留为新一轮」才会在原回答下方加入修改后的图表、摘要和计算依据。最近一次试算可撤销。未收齐、单位矛盾或只有派生数值的记录，不会被当成完整原值。参见[在同一段对话里改数](CHAT.zh-CN.md#在同一段对话里改数)。

## 在自己的应用中使用

从源码构建的 `sayfig` 主入口可以在没有 DOM 的环境中计算和生成 SVG。

```js
import { comparePeriods, compareBases, periodFigure } from 'sayfig'

const items = [40, 72, 80, 124, 110, 148].map((value, i) => ({
  label: (i + 1) + '月', value
}))
const data = { items, unit: '杯', measure: 'value', relation: 'ordered' }
const result = comparePeriods(data)
if (result.ok) {
  const svg = periodFigure(result, { title: '咖啡摊上半年的销量' })
  const normalized = compareBases(result, [1, 3], true)
  console.log(result.highest, normalized?.rows, svg.length)
} else {
  console.warn(result.reason)
}
```

`highest` 里的序号和 `compareBases` 的两个参数位置都从零开始，指向原始时间列。`growthIssue` 说明为什么缺少增长率。`compareBases` 在比较不可用时返回 `undefined`。需要原始单位时，把第三个参数设为 `false`。

在浏览器中可以按下面的方式接入。沿用上面的 `data` 和 `items`，将 `host` 换成要挂载的元素。

```js
import { mountComparison } from 'sayfig/chat'

const view = mountComparison(host, {
  title: '咖啡摊上半年的销量',
  onSelect(index) { console.log(index) }
})
const periods = items.map(row => row.label)
function receive(confirmedRows) {
  return view.render({ ...data, items: confirmedRows }, { live: true, periods })
}
receive(items.slice(0, 2))
receive(items.slice(0, 4))
const final = view.render(data)
if (!final.ok) console.warn(final.reason)
```

每次传入已确认的全部记录。`live: true` 允许只到达一期，接收过程中不提供导出和最高点。`periods` 可省略，实收标签与声明的前缀不一致时，放弃未填的空位。数据无效时返回 `{ ok: false, reason }`，保留上次有效绘图，宿主可选择显示提示或隐藏旧图。

调用 `view.cancel()` 恢复最近一次完整绘图，`view.select(3)` 选中第四期，`view.showValues(false)` 切换到盲读。下载按钮的点击事件内可以调用 `await view.downloadPNG('coffee')`，也可以用 `await view.toPNG()` 获取 Blob。导出使用完整宽度和两倍分辨率，只包含三行主图，去掉临时选框。用完后调用 `view.destroy()`。

## 验证

```sh
npm run demo
node --test tests/compare.test.mjs
node --test --test-name-pattern='one timeline|mountComparison|real chat previews|explicit date guides' tests/edits.browser.test.mjs
```

[数值和几何测试](../tests/compare.test.mjs)读取实际生成的 SVG，检查山脊的高度、织带相对于零线的有向长度和圆点位置。十组数据、两种屏幕布局，每种检查原值的 15 对和两行各 10 对，共 700 对。另有并列、零基期、数据缺口、改数传播、日期预留和局部放大测试。

[浏览器测试](../tests/edits.browser.test.mjs)覆盖等待响应、逐段绘制、取消恢复、隐藏读数、键盘操作、窄屏、下载和对话历史。测试用可控的分片，不消耗模型额度。
