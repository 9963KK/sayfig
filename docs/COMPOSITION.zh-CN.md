# 拿掉数字，你还能读懂这幅画吗？

[隐去数字看六幅图](https://9963kk.github.io/sayfig/features/#composition/books-overview-blind) · [带着数据比较](https://9963kk.github.io/sayfig/features/#composition/books-overview) · [试一试只有部分画法适用的情况](https://9963kk.github.io/sayfig/features/#composition/rates-compare)

也可以从[没有数值的三份清单](GROUPS.zh-CN.md)开始。沿经纬找一项属于谁，数实心花瓣看它出现于几组。只有一组完整包含另一组且没有部分交叉时，才用色块的边界表达归属。

一家书店周一到周日卖出 **54、108、76、92、88、153、129 本**书。先别算，看看哪天最多、哪天最少。再找一找，哪两天卖得很接近？

[![同一周的七天，在山脊、花圃、色块、色环、横条和织带中的对应位置。图中只写星期，隐去数值和答案标记。](composition-grid.png)](https://9963kk.github.io/sayfig/features/#composition/books-overview-blind)

周六最多，周一最少。周四和周五只差四本。读者可以凭轮廓看出前两个答案，第三个问题更考验画法。**读数应当用来核对图形已经传达的关系。** 精确到最后一位、检查单位和追溯来源时，仍然需要数字。

没有数值时，读者还可以沿着箭头追一次退修，在枝叶或边界中找归属，或核对两个成员之间的往来。详见[连接、归属和条件如何进入构图](STRUCTURE.zh-CN.md)。

## 问题先于画法

[Kim 和 Heer 对不同任务与数据分布的研究](https://idl.uw.edu/papers/task-data-effectiveness)给了这次实验一个出发点。同样的编码，换一个问题或一组分布，读起来可能很不一样。[Saket 等人对基础图表的研究](https://arxiv.org/abs/1709.08546)也把任务拆开测试。这两项研究没有给下面六种插画排名。这里的对应关系是 Sayfig 提出的、可以检验的设计假设。

| 要读什么 | 这周的例子 | 首选画法 | 隐去数字之后看哪里 |
| --- | --- | --- | --- |
| [走势](https://9963kk.github.io/sayfig/features/#composition/books-trend-blind) | 周三回落，周末冲高 | 山水长卷 | 沿同一条山脊看相邻圆点的高低 |
| [高低](https://9963kk.github.io/sayfig/features/#composition/books-compare-blind) | 周六比周日多卖 | 瑞士平面 | 比较从相同零点出发的条形右端 |
| [份额](https://9963kk.github.io/sayfig/features/#composition/books-share-blind) | 周六占 153 / 700，约 21.9% | 几何抽象 | 看周六色块占整幅画的面积 |
| [增减](https://9963kk.github.io/sayfig/features/#composition/books-change-blind) | 周六比前一天多 65 本，周三少 32 本 | 经纬织纹 | 看织带在零线上方还是下方，以及伸出多远 |
| [具体对象](https://9963kk.github.io/sayfig/features/#composition/books-collection-blind) | 辨认一周里最突出的一天 | 植物图鉴 | 从同一地平线比花心高度，用花冠大小复核 |
| [强弱与重复](https://9963kk.github.io/sayfig/features/#composition/books-rhythm-blind) | 周六有五个满圈，周一不足两圈 | 色彩律动 | 从中心往外数满圈，再看外圈的角度 |

换到[面包店的六个月](https://9963kk.github.io/sayfig/features/#composition/bakery-trend)。六月的山峰最高，但点「看增减」，最突出的织带变成四月，因为 192 − 148 = 44。再切到[看增长率](https://9963kk.github.io/sayfig/features/#composition/bakery-growth)，最高的织带移到二月。同样是向上的变化，二月从 126 个增到 165 个，增幅约为 30.95%，略高于四月的 29.73%。两张图都只有五道织带，一月没有上期。负数向下，零的高度为零。

从「读懂问题」点「接着试」时，构图会沿用要比较的量。选中「看增长率」后，分段播放的输入仍是六个原始数值。到第二期才有第一道织带，接下来每多一个原值就能算出一个变化。进入「一图三问」会先把上期拉齐到 100。任何一步都可以回到原值核对。

### 哪些构图手法可以借来

| 视觉参考 | 在 Sayfig 里怎样使用 | 边界 |
| --- | --- | --- |
| [大都会博物馆介绍的中国手卷](https://www.metmuseum.org/essays/chinese-handscrolls) | 借用逐段展开的阅读节奏。沿用输入从左到右的时间顺序，几层墨色都来自同一条数据线 | 圆点是观测值。连接只引导视线，不能凭曲线推断两点之间的实测值。缺期时不连线 |
| [英国皇家植物园的植物绘画](https://www.kew.org/read-and-watch/what-is-botanic-art) | 用花与根部的距离表达数量，花冠半径随数值的平方根变化。花瓣数量固定 | 只有花冠外接圆的面积按量变化。叶片与花色没有计数含义，不用花朵表达负数和独立比率 |
| [蒙德里安的平面构成](https://www.philamuseum.org/objects/53955) | 以水平、垂直的边界递归分割整张画布。矩形的数学面积正比于各项份额 | 分隔线和像素取整影响可见墨色。没有共同分母就不切分，时间先后也不能依靠色块位置推断 |
| [索尼娅·德劳内的色彩对比](https://www.museothyssen.org/en/collection/artists/delaunay-sonia/simultaneous-contrasts) | 同一圈层用同一种颜色。原值按固定单位累加成环，余量按顺时针角度画。问占比时改为同半径的单环 | 读圈数和转角。不同半径的环，不能用墨色面积或弧长直接相加 |
| [瑞士平面设计与网格](https://access.posterhouse.org/exhibition/swiss-grid-2/) | 名称、标记和数值分列对齐。常规比较用长度，接近的值和温标改用点的位置，份额用带有完整底轨的横条 | 点的位置表示组内范围，左端是最小值。不能把位置差当作零起点的倍数 |
| [MoMA 的施特尔茨与阿尔伯斯织物展](https://www.moma.org/documents/moma_catalogue_2297_300062967.pdf) | 用同一条经纬网格承载织带。每一条都从零出发，长度表示绝对值，方向表示正负 | 织纹辅助识别方向，读量看端点。纹路不代表额外的数值 |

这些是按数据生成的矢量图形。其构图规则和图形由项目实现，未嵌入馆藏图像。

## 一次决策怎样完成

1. **确定问题。** [信息理解](UNDERSTAND.zh-CN.md)先区分原值、增量、增长率、占比和不需要作图的请求。构图层接收已经算好的记录，沿用原始顺序、单位与选中行。
2. **核对画法能否表达答案。** 先检查单位、顺序、符号、共同分母、记录数以及是否有缺项。再问删除数字后还能不能回答。例如「看占比」只保留整幅面积、整圈角度和完整底轨三种明确表达分母的画法。
3. **在合适的画法中选择。** [Draco](https://idl.uw.edu/papers/draco)把可视化知识写成约束。本项目采用一组可追踪的排除条件与优先顺序。每个候选都带有几何编码及理由，规则见 [planComposition](../src/composition.ts)。
4. **处理例外。** 提问点名折线图或手动固定柱状图时保留原图型。流程、层级和关系走单独的构图规则。不同单位的指标和说明文字保留各自结构。单独设置某张图的风格不会修改相邻的文字、来源和数据快照。
5. **检查变化是否有意义。** 改一个值时，观察图形相对其他项的位置、长度或面积怎样变。切换指标时重新计算重点。自动选择与手动选择共用同一套适用性检查。

### 可以复现的边界

- [四个渠道的转化率](https://9963kk.github.io/sayfig/features/#composition/rates-compare)刚好加到 100%。四个渠道有四个分母，所以只能比较。接入方应明确标注 `measure: 'rate'`。
- [缺了三月的记录](https://9963kk.github.io/sayfig/features/#composition/gap-compare)没有连续时间轴。保留原来的五条记录，不补零，也不把二月到四月画成相邻两个月。
- [气温](https://9963kk.github.io/sayfig/features/#composition/climate-trend)能看走势。摄氏温度不能按绝对量拼成份额。零下气温保留正负方向或用点位表示。
- 改成七个相同的数时，应当出现并列，不能为了画面起伏硬造山峰。原值极差小于绝对最大值的 8% 时，走势或比较任务优先采用范围内的点位。山脊也保留最小显示跨度。
- 复杂花冠、色块和圆盘最多 8 项，山脊和织带最多 16 项，较长的比较列表最多 42 项。超出后交还原图。极小的花、面积和圆弧也有限制。阈值都是目前画幅下的设计取舍，尚未通过人群试验校准。

## 同一条时间线上的三个问题

[一图三问](https://9963kk.github.io/sayfig/features/#period-comparison/coffee-blind)把原值、增量、增长率排在相同的日期下。先隐去数字和标记，从山脊、织带、圆点上各找一次最高点。点击一列，可以顺着计算找到它的上期。[比较基数、流式接入与验证](COMPARE.zh-CN.md)记录了三行如何共用时间位置，以及差距太小时如何给出独立的放大刻度。

## 接入已有对话

前端可以自行选择是否开启自动艺术构图。`sayfig` 主入口不需要 DOM，适合用同样的规则做服务端检查。

```js
import { planComposition } from 'sayfig'

const labels = ['周一', '周二', '周三', '周四', '周五', '周六', '周日']
const items = [54, 108, 76, 92, 88, 153, 129].map((value, i) => ({
  label: labels[i], value
}))
const block = { type: 'trend', unit: '本', relation: 'ordered', items, focus: 'highest' }
const plan = planComposition(block, { task: 'share', whole: true })
console.table(plan.candidates)
console.log(plan.applied, plan.selected) // abstract, [5]
```

`task` 可选 `overview`、`trend`、`compare`、`share`、`change`、`collection`、`rhythm`、`read` 或 `structure`。`overview` 用于探索所有可行的画法。`change` 只决定怎样画变化量。需要计算增量或增长率时先使用 `understand` 或 `calculateMetric`。`whole: true` 表示业务方已确认记录能合成一个整体。不能用它绕过负数、独立比率、温度、重复名称等检查。未提供这个标记时，`relation: 'parts'` 和已校验的组成类图表也能说明分母。

```js
import { mountMessage } from 'sayfig/chat'

const message = mountMessage(document.querySelector('#answer'), {
  context: { question },
  previewQuestion: true,
  composition: { auto: true },
  controls: true
})

// 在等待网络之前开始，这样提问中已确定的记录可立即预览。
const stream = message.begin()
try {
  for await (const chunk of modelJSON) stream.write(chunk)
  stream.finish()
} catch (error) {
  stream.cancel()
  throw error
}

console.table(message.compositions[0]?.candidates)
message.setView(0, { style: 'original' })
```

当问题只明确了时间范围，例如「画出周一到周日的销量走势」，`previewQuestion` 会先画出七个日期。山水图按这个顺序接到记录时，圆点会落在预留的列上。还没收到的日期没有高度或连线。记录与预期日期不符时，立即改用实际序列。用户已经给出完整数据时，优先用这些记录画图。

示例中的 `modelJSON` 是宿主提供的 JSON 文本分片。若已经有 SSE 类型的 `Response`，可以在请求前调用 `message.begin()`，随后使用 `consumeSSE(response, stream)`。内置的 `message.consume(response)` 会在收到响应后才开始。`message.compositions` 按最终区块位置排列，正文的对应项是 `null`。`recommended` 是规则的首选，`applied` 是实际画法，`mode` 区分自动、手动、固定图表、保留原图和不适用时的回退。

[清单内构图比较的实现](../demo/composition/controller.mjs)在同一组记录上创建多个 `mountMessage` 实例。打开 `composition.showValues: false` 可以在支持的插画里隐去读数。试读还会显式设置 `focus: 'none'` 并去掉 `focusRows` 和结论，避免直接泄露答案。普通图表、自定义组件和相邻正文不受这个选项控制。

### 从首段到完成

- 提问能明确识别出一组完整的数值记录时，线上对话会在请求前显示有标识的本地预览。提问未给出数据时，等模型的实际输出。用户明确要求纯文字时跳过。
- 按浏览器帧合并 JSON 分片。数字后面还没有分隔符时继续等，避免把 `126` 先当成 `1` 或 `12`。多条记录在同一个网络包里时可以同帧出现。入场动效不会阻塞正文或提交。
- 总数未确认时先展示原值。几何分割和份额要等完整分母，最终重点和结论只在提交后出现。中断后撤回预览。重新生成和换构图均保留模型原始快照的语义。
- 联网进度只使用服务端确认的搜索事件。回答流和来源分开。选构图、切换画法、试读和导出都不需要再次调用模型。

## 如何验证

```sh
npm run pages
node examples/compositions.mjs
node --test tests/composition.test.mjs tests/answer.test.mjs tests/web-search.test.mjs
node --test tests/edits.browser.test.mjs
```

浏览器测试需要本地 Chromium 或 Chrome，可用 `CHROME_PATH` 指定。最后一组测试通过可控的响应流分别放行两条、四条、六条记录，在发送 `done` 前检查 SVG、正文和未发布的结论。还检查中止、重试、历史恢复、窄屏和 PNG。

### 画面是否真的随数据变化

用相同的七天数据，逐次只改一天的值。比较时去掉文字、颜色和选中标记。另一次保持数值完全不变，把问题强调的行从周四改成周六。[复现脚本](../examples/compositions.mjs)可额外传入以前版本的构建目录，例如 `node examples/compositions.mjs ../previous/dist`。

| 本地检查 | [旧版 5f36ed5](https://github.com/9963KK/sayfig/tree/5f36ed568caad7698ded2092dd5d8d3638f42e01) | 当前实现 |
| --- | ---: | ---: |
| 改一条数据，图形几何是否改变 | 35 / 35 | 42 / 42 |
| 只改焦点行，画面标记是否变化 | 0 / 5 | 6 / 6 |
| 七个星期标签是否全都直接写在图形内的 SVG 上 | 0 / 5 | 6 / 6 |

旧版已经能对数值做出反应。旧版的日期主要放在图外的图例中，瑞士平面使用 HTML 列表。最后一行只检查 SVG 内的直接标注，不能据此认为旧版没有日期。

[几何测试](../tests/composition.test.mjs)还有两组独立检查。

- 7 个样本可组合出 34 个读图情境。每个情境尝试 6 种画法，共 204 次。140 次使用插画，64 次按规则保留原图。检查渲染结果和候选理由是否一致。这组计数用于描述覆盖范围。
- 10 组七天数据，包含时间顺序轮换、完全相等、并列最高和小幅差异。剥离数字、颜色和答案提示，从 SVG 的实际坐标、长度、面积或圆弧读回大小次序。6 种画法 × 10 组 × 21 对，1,260 次检查通过。另测 224 种矩形分割，核对覆盖面积和交叠。程序能分辨很小的坐标差，人眼未必能分辨。

### 人在没有数字时读得懂吗

[进入试读](https://9963kk.github.io/sayfig/features/#composition/books-overview-blind)，点击「试读一下」。每轮包含六种构图和一张普通柱状图。使用同一组量级并打乱日期和画法次序。可以选「销量最高」或「增量最大」。后者特意让销量最高日与增量最大日分开。图中保留日期，去掉数值、重点和答案。

答题后另行记录是否愿意再看，可跳过。用时从内容绘制后开始，切到后台的时间会扣除。结果只留在当前窗口，可下载 JSON。参考[关于可视化记忆的研究介绍](https://seas.harvard.edu/news/what-makes-data-visualization-memorable)，本实验分开记录读对、用时和个人喜好。它不测试长期记忆。

目前没有真实参与者的统计结论。每种画法每轮只有一道题，题目顺序、设备、日期排列以及熟悉程度都会影响结果。后续值得检验的是，当读者从找最高值转向比较相邻增量时，连续的空间顺序能否减少选错日期的情况？如果某种画法只提高喜好，读对率下降，就不应据此提高该任务下的自动推荐顺序。
