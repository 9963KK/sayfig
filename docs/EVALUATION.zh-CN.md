# 一幅画帮读者判断对了吗？

[直接试读](https://9963kk.github.io/sayfig/features/#evaluation/options) · [题目和答案](../demo/catalog/evaluation-sets.mjs) · [本地判定代码](../src/evaluation.ts) · [原文读图指南](READING.zh-CN.md)

先拿走图下的结论。你能从画面看出，哪间场馆没有白板，哪间还没答复？接下来换一份材料，直接读原文。最后再把同一份新材料画两次，看看你更喜欢哪幅。

这三步分别问了画面传达了什么、画图值不值得、画面本身是否讨人喜欢。只想知道一个词在哪几句时，原文标记可能就够了。没有可核实的阅读任务时，可以直接保留文字。

## 从信息到形式

| 信息分析 | 信息重点 | 信息展示 | 艺术形式 |
| --- | --- | --- | --- |
| [找交集](https://9963kk.github.io/sayfig/features/#evaluation/groups)　三份清单 | 哪一项恰好在两组中出现 | 不把三组都有的项算进去 | 经纬织谱、套色花印 |
| [看差异](https://9963kk.github.io/sayfig/features/#evaluation/groupdiff)　指定两组 | 甲列出、乙没列出的是哪一项 | 第三组不限 | 经纬织谱、套色花印 |
| [查归属](https://9963kk.github.io/sayfig/features/#evaluation/groupmember)　指定名称 | 到底是哪两组列出了它 | 看清位置或角度，只有组数不够 | 经纬织谱、套色花印 |
| [看包含](https://9963kk.github.io/sayfig/features/#evaluation/groupnest)　四份清单 | 哪一组的每一项都在参照组里 | 不能把包含方向颠倒，另设项数更少的干扰组 | 嵌套色块、经纬织谱 |
| [核来源](https://9963kk.github.io/sayfig/features/#evaluation/sources)　三个来源与明确更正 | 哪一处的当前写法与另外两处不同 | 更正只划掉同一来源点名的原说法，保留新旧原文 | 对位表沿列比较位置，剪报栏把相同写法收在一栏 |
| [看转化](https://9963kk.github.io/sayfig/features/#evaluation/rates)　每一组的访问与下单人数 | 谁的转化率最高 | 交替安排两项最高值在同组和不同组的情况，检验能否分清 | 对开标尺从同一行向左右看，点线谱上下分排读方点和圆点 |
| [对清单](https://9963kk.github.io/sayfig/features/#evaluation/lists)　两个标题与逐项名称 | 指定一边独有哪一项 | 区分只在左边、两边都有、只在右边 | 套色拱窗按区域分组，对生叶谱按名称逐行配对 |
| [核条件](https://9963kk.github.io/sayfig/features/#evaluation/options)　场馆、设备与证据 | 哪个场馆的指定设备还有疑问 | 每项保留有、缺、待确认三种状态 | 门廊区分整体可用性，矩阵让目光沿着同一列移动 |
| [查排期](https://9963kk.github.io/sayfig/features/#evaluation/schedule)　场次、时段与雨天地点 | 雨天哪两场同时用到同一处 | 统一时间轴，排除取消、不同地点、首尾相接 | 横排套印与竖排时段都保留起止位置 |
| [走流程](https://9963kk.github.io/sayfig/features/#evaluation/flow)　步骤和带条件的箭头 | 从分岔沿指定条件走一步 | 让条件靠近对应的箭头 | 换乘线路与水路长卷 |
| [找归属](https://9963kk.github.io/sayfig/features/#evaluation/tree)　直属关系 | 谁和指定成员同组 | 看最近的共同上级 | 枝条分叉与嵌套色框 |
| [看依赖](https://9963kk.github.io/sayfig/features/#evaluation/network)　有方向的连接 | 直接依赖谁 | 区分箭头的来向、去向和多步路径 | 星座连线与关系织谱 |
| [比增减](https://9963kk.github.io/sayfig/features/#evaluation/change)　同单位、有正有负的变化量 | 哪一天净增最多 | 固定零线，比较正向长度 | 瑞士平面的横条与竖向织纹 |

## 先排除能用代码查出的误导

[题目检查](https://github.com/9963KK/sayfig/blob/main/tests/evaluation.test.mjs)逐条核对原始记录、预先写好的答案和两种构图的适用性。例如选址题会问到具体设备，不能只看场馆是否合格。浏览器用聊天页同一套 `mountMessage` 绘制，若实际画法和被测画法不同，就停止该题，不能把回退图记在选定的画法上。

这一轮在 Chromium 中，使用 276、320、382、534、590、772、878 像素宽的容器检查。两个可重放的例子暴露了问题。

| 检查 | 旧版 [a5e52c6](https://github.com/9963KK/sayfig/commit/a5e52c6a5a6b5d343515e361f50ee0e5ed244d3f) | 调整后 |
| --- | --- | --- |
| [放映场地](https://9963kk.github.io/sayfig/features/#read-options/check-gaps-doors-forms) 同一行同时露出缺项和待确认项的图形 | 门廊 0/7，矩阵 7/7 | 门廊和矩阵分别 7/7 |
| [短时交叠](https://9963kk.github.io/sayfig/features/#read-schedule/check-venue-overprint-forms) 重叠色带至少 3 像素，或有独立可见的定位标记 | 横排 16/35，竖排 14/35 | 横排和竖排分别 35/35 |

排期从 08:00 到 21:00，交叠分别为 1、3、5、15、30 分钟。3 像素只是此次检查使用的几何门槛。画布始终按真实时长绘制。当交叠在 212 像素的参考轴上连一个斜纹周期（6.5 像素）都放不下时，在中心补一枚菱形。标记大小固定，不能用来估算时长。另测首尾相接的场次，不能画出交叠。竖排的时间刻度也不能被宿主页面的边距推到色带下面。

这些结果只说明被测标记能显示。要知道读者能否分辨，还需让读者实际作答。

### 复查改动

从源码目录运行 `npm ci` 和 `npm test`，即可重放判题和浏览器测试。已经构建后，可单独运行 `node examples/check-readability.mjs`。需要 Chromium，可以用 `CHROME_PATH` 指定浏览器路径。

这份[浏览器检查](https://github.com/9963KK/sayfig/blob/main/examples/check-readability.mjs)用 264、318、418、834 像素四种宽度绘制 13 项任务各 9 道题的两种画法，共 936 次。它从实际长度还原转化率最高的渠道，核对清单中每项的归属、条件标记数量、结构节点的文字、数值提示的隐藏状态和横向溢出，报告所检查标签越界或边框在两个方向上重叠超过 2 像素的情形。输出含题号、画法、宽度和问题。它无法检测所有笔画遮挡，也无法替代其他设备、字体和读者的检验。

### 多组清单

[四项试读](https://9963kk.github.io/sayfig/features/#evaluation/groups)把辨认组数、区分两边、认出组名与辨认包含方向分开计分。前三项共用清单。如果同一位读者连续参加，要记录顺序，避免将记忆带来的优势记到某种构图名下。含选项的题，先在原文中找出完整答案，再核对哪些候选符合条件。

[专门的画面检查](https://github.com/9963KK/sayfig/blob/main/examples/check-group-layout.mjs)把结论和强调标记藏起来，逐一从织结对应的列、花瓣的角度或色块边界还原归属。16 组材料、6 种宽度共 438 幅图。其中 222 幅检验基本归属，216 幅还要读出指定组别的条件。后者把实底、虚线框和留白分别读作「列出」「未列」「不限」，再从图形重建答案，与直接读原清单的结果核对。另有 288 次多组试读画面检查，计在上面的 936 次中。

若读者数得对花瓣却认错组名，先改图例和方向，不能仅靠扩大数字。若读者误把面积看成人数，先改边界与留白。每次改动后保留同一套判断题，再换新材料复核。自动检查只能说明图中有相应证据，审美与易读性仍待真人试读。[构图依据](GROUPS.zh-CN.md)

### 来源分歧

[找出写法不同的那一处](https://9963kk.github.io/sayfig/features/#evaluation/sources)。用独立答案核对原文，再隐藏结论和重点标记。对位表中，沿着方块所在的列找不同。剪报栏中，按同一张剪报内的来源找不同。自动检查从实际位置重新算出哪一处单独出现，跳过有删除线且明确标为已更正的旧记录。若换图后选中另一处，先检查是否把分组顺序误当成原文顺序。

### 人数与比例

在[同一道题](https://9963kk.github.io/sayfig/features/#read-rates/countrate-spread-forms)上先隐藏数值和结论，看能否分清下单人数和转化率。`node examples/check-rate-layout.mjs` 检查六组材料、六个容器宽度和两种构图，逐项对照位置和长度。空心零值、极小正数和没有分母的情况分别检查。详见[实验记录](EXPERIMENTS.zh-CN.md#人数多和比例高是同一组吗)。

这些检查只能证明图形按预期编码。另开[看转化](https://9963kk.github.io/sayfig/features/#evaluation/rates)再答新题，独立记录作答、用时与喜欢的构图。尚无真人试读结果时保留两种画法。

## 一个人怎样试读

在对话页打开「功能清单」里的「读图与审美」，或者从相应条目点「试读同类题」。题目使用内置材料，不读取当前聊天。每个任务含一份可预览的例题和九份互不重复的测试材料。13 项任务共 117 个题目与材料的组合。其中三种多组问题共用材料，不能当作 117 份独立样本。重复开始时会用到相同的题库，已经做过的题可能有记忆效应。

1. 每轮三次判断，原文和两种构图各一次。两轮共六题。随机分派材料、轮换呈现顺序，同一人无需用不同画法重复回答同一道题。图形保留名称、方向和图例，隐藏自动结论、逐项解释和可直接抄读的数值。原文保留完整数字。测的是在这些具体条件下的表现。
2. 每轮再用一份新材料画两幅，不显示画法名。首次左右位置随机，第二次交换。窄屏从上到下排列。选喜欢的一幅、差不多、都不喜欢，或跳过。可以勾选平衡、留白、节奏、形状和色彩，说明关注点。这些词只记录选择的线索。
3. 先看首次判断。答错或选「看不出来」都计入尝试。时间从绘制后开始，只汇总答对的题。暂停、切到后台或关闭对话中的功能清单会中止计时，恢复后这道题不参与时间统计。选图和新题另列。
4. 两次读对且两次获选的画法，可进入一题复核。如果只有一种呈现两次都读对，也可以试它，包括原文。两次都选「都不喜欢」时，仅考虑两题全对的原文。证据不够就保留原有选择。
5. 复核用第九份材料，不能提前用于选图或算成绩。复核答对后，若有误读，结果页自动用候选方式重画第一道误读题，与第一次的呈现并排核对。复核答错或看不出来就显示原文。展开任一题可对照原文与两种画法，不会改写首次选择。

通过新题复核后，对清单、核条件、查排期三类任务可以把建议带回对应的功能条目。只传读法，不传试题内容或作答记录。预览使用该条目里的材料。如果当前有尚未重画的编辑，系统会保留输入。要改动聊天中的图，还要另点「应用到本轮画布」。[清单实验](EXPERIMENTS.zh-CN.md)记录了可以由代码验证的部分。

每种呈现只有两次初始判断，题目难度和先前经验都会影响结果。用时反映阅读、设备和操作的合计，不设速度奖励。当前试读需要能看清画面。对依赖辅助技术的读者，建议另测原文、标签和键盘操作。没有汇总读者数据，也没有用这几道题训练模型或改动公共默认值。

## 如何根据结果迭代

- **读错了什么？** 如果两幅图都错在同一条关系，先核对材料、问题和标准答案。若原文也反复读错，检查条件有没有歧义。
- **哪种构图漏掉了证据？** 若喜欢门廊却把未知看成了缺少，先修复状态标记。保留原来的题做回归，再用新的、未做过的材料验证。
- **什么细节值得保留？** 在判断都正确的构图中，观察读者在新材料上是否仍然偏好同一幅。下一次只改变一个可验证的细节，例如留白或标签位置，更新题库版本，重新对照原文。

读图任务、答题正确性和用时的区分参考了 [Saket 等人的任务比较](https://arxiv.org/abs/1709.08546)。问读者更喜欢哪张图的做法借鉴了[用成对选择研究布局](https://arxiv.org/abs/2101.03680)的方法。它只能描述相对偏好。若要比较独立的美感量表评分，可以参考 [BeauVis](https://arxiv.org/abs/2207.14147)。这里的五个可选理由没有使用该量表，也没有经过等效的心理测量验证。

## 在自己的对话端接入

`startEvaluation` 与 `evaluate` 是两个本地函数，不依赖 DOM、模型、网络或存储。传入的 `EvaluationSet` 提供任务名、版本、两种画法的标识和九道题的编号、选项与答案。实际绘制交给宿主。`text` 留给原文，`tie` 和 `neither` 是选图时的保留值。换了题目、答案、排版或实验条件时应更新 `revision`。

```js
import { startEvaluation, evaluate } from 'sayfig'
import { evaluations } from './demo/catalog/evaluation-sets.mjs'

const set = evaluations.schedule
const session = startEvaluation(set)

function recordChoice(choice, ms = null, reasons = []) {
  const { next } = evaluate(set, session)
  if (!next) return
  const response = next.kind === 'compare'
    ? { choice, ms: null, reasons }
    : { choice, ms }
  const proposed = { ...session, responses: [...session.responses, response] }
  const report = evaluate(set, proposed)
  session.responses = proposed.responses
  return report
}

const first = evaluate(set, session).next
const item = set.items.find(x => x.id === first.id)
// 宿主按 first.form 展示 item，收到用户的选择后才调用 recordChoice。
```

`next` 是下一道题。判断题传入选中的文字，无法判断传 `null`。选图题传入画法标识、`tie`、`neither` 或 `null`。`measures` 分开返回次数、答对数、看不出来次数、用时中位数和偏好票。`check` 是单独的复核记录，`recommendation` 只在复核通过后出现。具体的选择与绘制见[清单内的实现](../demo/catalog/evaluation.mjs)。

刷新或换任务后记录清除。只有点「导出记录」才生成本地 JSON。重新分析时，用同一版本的题库运行 `evaluate(set, data.session)`，以重新计算的结果为准。导出文件可编辑，不应当作经过认证的成绩。
