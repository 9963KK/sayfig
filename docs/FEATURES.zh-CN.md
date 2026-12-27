<!-- Generated from demo/catalog/data.mjs by npm run demo. -->
# Sayfig 说画 · 功能清单

v0.5.0-rc.5 · [在线体验](https://9963kk.github.io/sayfig/) · [交互清单](https://9963kk.github.io/sayfig/features/) · [项目首页](../README.md) · [API 手册](API.zh-CN.md) · [下载交互版与源码](https://github.com/9963KK/sayfig/archive/refs/heads/main.zip)

在[对话](https://9963kk.github.io/sayfig/)中点「功能清单」，可以比较数据、追踪关系，或把一段话换两种画法。试试[对照新旧版清单](https://9963kk.github.io/sayfig/features/#read-lists/difference-arches-forms)、[核对缺项和待确认项](https://9963kk.github.io/sayfig/features/#read-options/check-gaps-doors-forms)，也可以[比较原文与图形](https://9963kk.github.io/sayfig/features/#evaluation/options)，分别记录判断和审美偏好。下载并解压源码后，离线打开 `demo/features.html` 可以预览组件和复制画布 JSON。

[十类原文的读图指南](READING.zh-CN.md) · [探索总览与实验记录](EXPERIMENTS.zh-CN.md)

[数值与时间 4](#数值与时间) · [流程、层级与关系 3](#流程层级与关系) · [从原文到画面 10](#从原文到画面) · [读图与审美 1](#读图与审美)

[艺术构图示例 3](#艺术构图示例) · [数据图表 8](#数据图表) · [图文与交互 10](#图文与交互) · [结构与流程 6](#结构与流程)

[页面版式 4](#页面版式) · [外观主题 5](#外观主题) · [实时渲染 7](#实时渲染) · [数据与编辑 8](#数据与编辑) · [快照与历史 3](#快照与历史) · [模型与工具 7](#模型与工具) · [应用接入与扩展 8](#应用接入与扩展) · [使用范围](#使用范围)

## 数值与时间

改动一笔销量，沿着四项看它怎样影响图和结论。

- **[读懂问题](../src/understand.ts)**　`understand`　同一组记录，换个问法，看该比原值、增量还是增长率。　[在清单里试用](https://9963kk.github.io/sayfig/features/#understand)<br>
  在对话里输入问题和完整记录，发送前可核对读图重点与依据。问「增长最快」时可以选择比较增量还是增长率。遇到缺期或单位不一致会提示核对。只是查天气这类实况、回答里又没有能逐项核对的数值时保留文字，不要求补充数据。

- **[比较艺术构图](../src/composition.ts)**　`planComposition`　隐去数字，看山脊、花心、色块和织带能否讲清差别。　[在清单里试用](https://9963kk.github.io/sayfig/features/#composition)<br>
  接着用上一步选定的比较口径，按单位和顺序筛选六种艺术构图。可放大、试读和下载 PNG。使用本轮原值时，点「应用到原图」只修改对应图形。

- **[边回答边画](../src/stream.ts)**　`mountMessage.begin`　看每条记录落到画布上，试试中途停止和恢复。　[在清单里试用](https://9963kk.github.io/sayfig/features/#stream)<br>
  实时生成时，画布只使用已收到的完整数值。比较增长率时，收到第二期才能画第一道织带。提问已经给出的日期可以先排好位置。下面用本地数据模拟分片，取消后恢复上次的完整图。

- **[一图三问](../src/period-view.ts)**　`mountComparison`　改一个数，看原值、增量和增长率怎么变，再用新数据追问。　[在清单里试用](https://9963kk.github.io/sayfig/features/#period-comparison)<br>
  多轮交互与编辑支持点击日期核对计算，拉齐起点比较增长率。在聊天里可以把试算保留为新一轮，接着问「那增长率呢？」。

## 流程、层级与关系

跟着一篇稿件看流转，从一张目录找归属，再顺着连线看谁和谁协作。打开一项，换种画法，试着追问或改动一处。

- **[分岔与回路](../src/structure-flow.ts)**　`diagram · flow`　一篇稿件退修后，要回到哪一步？　[在清单里试用](https://9963kk.github.io/sayfig/features/#map-flow) · [工单分流](https://9963kk.github.io/sayfig/features/#map-flow/tickets)<br>
  线路上的箭头指向下一步，虚线标出返工。水路长卷保留分流和汇合。在排版与付印之间加一道校对，或看不同工单如何汇合到回访。

- **[层级与归属](../src/structure-tree.ts)**　`diagram · tree`　插画由哪个组负责？它和谁同属一组？　[在清单里试用](https://9963kk.github.io/sayfig/features/#map-tree) · [图书分类](https://9963kk.github.io/sayfig/features/#map-tree/books)<br>
  顺着枝干找上级，或沿嵌套色框看成员。「移动成员」会带走它的下级。选「增加归属」可保留原组，图中会同时连出两条线。

- **[协作与依赖](../src/structure-network.ts)**　`diagram · network`　编辑收到谁的稿件，又和谁合作？　[在清单里试用](https://9963kk.github.io/sayfig/features/#map-network) · [服务依赖](https://9963kk.github.io/sayfig/features/#map-network/services)<br>
  有箭头的线表示方向，无箭头表示对等联系。星座连线适合沿线找人，关系织谱把多条联系逐行展开。可以沿服务依赖追问，分别查看直接依赖和经过多步的间接依赖。

## 从原文到画面

粘贴原文，先选要核对的问题。点「对照看」，可以比较两个问题用到的证据，也能用两种画法回答同一个问题。点图可核对原句，还能逐行播放、带入对话或下载双图。

- **[哪些功能恰好在两端出现？](../src/groups.ts)**　`compareGroups · groupBlock`　三端都有搜索。网页端和桌面端都有导出。找「恰好两端」时，该把哪一个算进去？　[在清单里试用](https://9963kk.github.io/sayfig/features/#read-groups)<br>
  数实心花瓣看一项出现于几组，沿着织谱查它属于谁。用「指定组别」对比两端的差异。再试「版本包含关系」，给审阅版加上批注，看看为什么色块不能再嵌套。

- **[三份通知，哪一处不同？](../src/sources.ts)**　`compareSources · sourceBlock`　官网和邀请函写着周五，海报写着周六。三处说法能确定日期吗？　[在清单里试用](https://9963kk.github.io/sayfig/features/#read-sources)<br>
  对位表逐行核对来源。剪报栏把相同写法归在一起。补充海报的更正，看看周六那条记录去了哪里。

- **[下单的人多，转化率就高吗？](../src/rates.ts)**　`compareRates · rateBlock`　甲有 60 人下单，乙有 20 人。把访问人数也放进图里，看看谁的转化率更高。　[在清单里试用](https://9963kk.github.io/sayfig/features/#read-rates)<br>
  人数看规模，比例看每组自己的分母。用对开标尺或点线谱分开比较。试着只改乙的访问人数，再看哪一边会变。也可用报名和到场记录。

- **[新版多了什么？](../src/reading-lists.ts)**　`compareLists`　两份清单叠在一起，哪些名称只在一边出现？　[在清单里试用](https://9963kk.github.io/sayfig/features/#read-lists)<br>
  比较清单或名单时，同名项归在一起，各自列出的项目留在两侧。点名称可核对原文和位置。

- **[周三发的通知，周几开幕？](../src/reading-revision.ts)**　`revisionChain`　公告发布日期、原定日期和更正日期各有各的位置。　[在清单里试用](https://9963kk.github.io/sayfig/features/#read-revisions)<br>
  撕页日历对照各版安排，红笔校勘标出更正前后。需要同一事件和明确的更正关系。单凭两种说法出现的顺序，无法判定哪个有效。

- **[从书店看，广场在哪边？](../src/reading-direction.ts)**　`directionsOf`　先读每一对地点的方向。换个参照点，看看哪些方位可以反过来读。　[在清单里试用](https://9963kk.github.io/sayfig/features/#read-directions)<br>
  罗盘只给出方向，不用长短暗示距离。路牌逐条列出原文位置关系，换参照点时只看直接写出的关系。路线、远近和步行时间需要补充资料。

- **[放映会可以选哪一间？](../src/reading-options.ts)**　`checkOptions`　哪家有投影，哪家明确没有，哪家还得问？　[在清单里试用](https://9963kk.github.io/sayfig/features/#read-options)<br>
  切换「符合条件」「明确缺少」「待确认项」。逐格核实条件时，问号表示证据不足，横线表示原文明确写了没有。

- **[哪间会议室被重复预订了？](../src/reading.ts)**　`planReading`　三场会议在时间上有重叠，只有两场用了同一间会议室。　[在清单里试用](https://9963kk.github.io/sayfig/features/#read-schedule)<br>
  先查哪段时间共用会议室，再切到「时间重叠」对照。斜纹只标出符合当前条件的时段。试着把版本复盘调到 10:00，核对冲突是否解除。

- **[谁的意见有前提？](../src/material.ts)**　`planReadingFollowUp`　读阅览室的三条发言，分开看愿望、顾虑和附条件的同意。　[在清单里试用](https://9963kk.github.io/sayfig/features/#read-voices)<br>
  同一位发言人沿用同一剪影。页边批注只标出能在原话里找到的条件，保留发言顺序。能看出哪些话有前提，无法据此判定方案是否通过。

- **[按原词校对文字](../src/reading-figure.ts)**　`materialBlock`　打开入场通知，查一查「登记」写在哪几句。　[在清单里试用](https://9963kk.github.io/sayfig/features/#read-passage)<br>
  默认保留原文。按需查找原词或比较字数，计数不代表重要性。

## 读图与审美

先看能不能判断对，再看喜欢哪种画法。可以直接读原文。

- **[换种构图，更好读吗？](../src/evaluation.ts)**　`evaluate`　拿原文和两种画法做一次比较。　[在清单里试用](https://9963kk.github.io/sayfig/features/#evaluation)<br>
  可试多组交集、来源分歧、人数与转化率、清单异同、排期、条件、流程、归属、依赖和数值增减。只用内置题目。结果留在本页，不影响聊天。

## 艺术构图示例

同一周的阅读记录，三种自定义画法。

- **[一线读完](../demo/art/garden.mjs)**　地图绘制　沿着圆点，读出七天的累计页数。<br>
  一周读了多少页？ 每读一页，沿曲线画一个点。用颜色区分每天的阅读量。

- **[一周花事](../demo/art/garden.mjs)**　植物图谱　比较七朵花的大小，找出读得最多的一天。<br>
  哪天读得最多？ 一天一朵花，一页一片花瓣。花心标出当天读了几页。

- **[七日构成](../demo/art/mosaic.mjs)**　几何抽象　看红色面积，读出周末占比。<br>
  周末读了几成？ 色块面积与阅读量成正比，两块红色代表周六和周日。

## 数据图表

看趋势、比较数量、拆分占比，或跟踪目标进度。

- **折线图**　`trend`　沿时间顺序看变化，找出高点和低点。<br>
  按传入顺序连线，至少需要两个有效点。适合逐日更新的阅读记录或气温。一张图画一组数。最高和最低气温这样的两组各用一张图，模型写成 series 时会自动分开，并在说明里标出组名。<br>
  必填 items。可选 unit、note。items 2–16 项，每项需 label、value。

- **横向条形图**　`chart`　比较不同渠道的人数，保留完整的类别名。<br>
  条长表示数量。按原顺序绘制，需要排名时请先对数据排序。<br>
  必填 items。可选 unit、note。items 1–10 项，每项需 label、value。

- **柱状图**　`columns`　看每月的净增减，正负值分列在零线上下。<br>
  同一单位的离散数值可以直接比较。把单位放在 unit 中，数值用数字。今年和去年这样的两组各用一张图，组名写在标题里。<br>
  必填 items。可选 title、note、unit。items 1–16 项，每项需 label、value。

- **环形图**　`donut`　把总数拆成几部分，看每部分占多少。<br>
  每项必须非负。提供原始数值即可，合计为零时不展示占比。<br>
  必填 items。可选 title、note、unit。items 2–8 项，每项需 label、value。

- **占比条**　`segments`　在一行里看构成，给周报留出更多空间。<br>
  以分段的长度表示占比，图例列出各项。使用非负数，合计为零时不展示占比。<br>
  必填 items。可选 title、note、unit。items 2–8 项，每项需 label、value。

- **雷达图**　`radar`　用同一把尺子比较多个维度的得分。<br>
  各维度需为非负数。可用正数 max 设统一上限，超过上限时自动扩展。<br>
  必填 items。可选 title、note、unit、max。items 3–8 项，每项需 label、value。

- **热力图**　`heatmap`　按七格一行读出连续多天的活动强度。<br>
  每格对应一条记录，按输入顺序排列。对齐自然周时，请先在应用里处理缺失日期。<br>
  必填 items。可选 title、note、unit。items 1–84 项，每项需 label、value。

- **目标进度**　`progress`　对照计划，查看各项任务完成了多少。<br>
  每一项都需要非负的完成值和大于零的目标值。各项可以设不同目标。<br>
  必填 items。可选 title、note、unit。items 1–10 项，每项需 label、value、target。

## 图文与交互

把结论、上下文、来源和后续操作放在一起。

- **主结论**　`hero`　用一个大数字或简短答案开篇。<br>
  适合天气、总量和摘要。标题必填，推荐放在页面首位。可加眉题、单位和一句解释。<br>
  必填 title。可选 kicker、value、unit、text。

- **指标组**　`stats`　并排读总量、天数和日均值。<br>
  每个指标可单独标注单位或注解，也能共用区块单位。汇总值由应用提供。<br>
  必填 items。可选 unit。items 1–6 项，每项需 value、label。

- **小标题**　`heading`　给长回答分节，提示下一段的内容。<br>
  最多 60 个字符。用演示版式时，小标题跟随下一块内容一起翻页。<br>
  必填 text。

- **正文**　`text`　用短段落、列表和链接补足背景。<br>
  最多 6,000 个字符。支持简化的 Markdown，包括加粗、行内代码、链接、项目符号列表、编号列表，以及用 # 开头的小标题。<br>
  必填 text。

- **重点提示**　`callout`　把最值得留意的一句话单独标出。<br>
  正文最多 300 个字符。tone 可用 info、tip 或 warn 表示信息、建议或提醒。<br>
  必填 text。可选 tone。

- **卡片列表**　`cards`　罗列项目、文章或参考资料，附上入口。<br>
  每张卡可加副标题、正文、标签和链接。站内路径交给应用处理，外部 HTTP(S) 链接在新标签页打开。<br>
  必填 items。items 1–8 项，每项需 title。

- **原文与读法**　`reading`　按人数与比例、日程、清单、短文、发言、选项、方位或更正记录逐条核对。<br>
  subject 决定如何核对原文，lens 选择重点，form 选择支持这一重点的构图。这里用矩阵检查场馆设备。<br>
  必填 subject、items。可选 origin、lens、form、motif、anchor、emphasis、change、expectedGroups、degree、include、exclude、member、rank、requirements。include 1–6 项。exclude 1–6 项。requirements 1–4 项。items 2–12 项，每项需 text。

- **引文**　`quote`　保留原话，标明出处和原文链接。<br>
  适合摘录访谈或文章。引文最多 300 个字符，可附来源名称和链接。<br>
  必填 text。可选 source、link。

- **SVG 插图**　`svg`　绘制常规图表难以表达的示意图。<br>
  接受最多 8,000 个字符的 SVG，可加图注。仅保留允许的基础图形、路径和文字等元素，过滤脚本、事件属性和外部引用。<br>
  必填 svg。可选 caption。

- **追问与导航**　`actions`　让读者继续提问，或打开站内页面。<br>
  按钮用 ask 传出问题，用 open 传出站内路径。点击下方按钮查看事件内容，示例不会发起请求。<br>
  必填 items。items 1–4 项，每项需 label。

## 结构与流程

比较多个方案，梳理时间顺序，解释系统如何运作。

- **对比表**　`compare`　把多个选项按相同维度逐行比较。<br>
  每行填写维度名称和对应的值，values 的顺序要和列标题一致。<br>
  必填 columns、rows。columns 1–4 项。rows 1–10 项，每项需 label、values。

- **时间线**　`timeline`　按时间讲述经历、历史和版本变化。<br>
  每条记录都要有时间和标题。按原顺序展示，适合把最近发生的事放在前面。一块放 12 项，13 至 24 项会分成前后两块，条目和顺序不变。<br>
  必填 items。items 1–12 项，每项需 when、title。

- **编号步骤**　`steps`　讲清如何完成一项操作。<br>
  按输入顺序连续编号，每步可以补充一段说明。<br>
  必填 items。items 1–8 项，每项需 title。

- **路线图**　`roadmap`　按阶段规划项目，标出关键节点。<br>
  每个阶段都有标题，可再写时间和说明。适合阶段较少、需要顺序阅读的计划。<br>
  必填 items。items 2–6 项，每项需 title。

- **流程图与关系图**　`diagram`　给出节点和连线，自动排列系统或数据流。<br>
  节点用 id 连接。可选向右或向下排布、连线文字、分组和主节点。<br>
  必填 nodes。可选 title、structure、direction、edges。nodes 2–16 项，每项需 id、label。edges 0–24 项，每项需 from、to。

- **分层架构**　`layers`　从上到下说明每一层的职责。<br>
  每层写名称和最多 8 个条目，还能添加备注。适合说明系统由哪些部分组成。<br>
  必填 layers。layers 1–6 项，每项需 name、items。

## 页面版式

调整区块的排列方式。四个预览共用同一份阅读周报。

- **文档**　`flow`　按内容顺序连续阅读。<br>
  默认版式。适合从头读到尾的回答，按原顺序呈现标题和正文。

- **看板**　`dashboard`　并排查看摘要、图表和关键指标。<br>
  按可用宽度排成一列或两列。只有一组数列且至少有两项有效数值时，提交后补充最高、平均和最低值。

- **杂志**　`magazine`　大标题、分栏图文和数据旁注。<br>
  通过刊头、分节和图注建立阅读顺序。含 2–12 条数据的数列在提交后附上明细。

- **演示**　`slides`　逐页讲解，可用左右方向键翻页。<br>
  把小标题与后续内容分成一页，操作按钮跟随前一块。聚焦画布后可按左右键翻页，也可以调用 goToSlide 并监听 canvas-slide。

## 外观主题

主题控制颜色、字形和装饰。换主题会保留数据与构图。

- **山岚**　`alpine`　青绿山景，配合浅色背景和暖色点缀。<br>
  在 gen-board 上设置 theme 属性即可切换。可以与四种版式组合使用，无需重新请求模型。

- **纸刊**　`folio`　米色纸底、朱红日轮和黑色曲线。<br>
  在 gen-board 上设置 theme 属性即可切换。可以与四种版式组合使用，无需重新请求模型。

- **极夜**　`orbit`　以深色星空和轨道纹样衬托亮色数据。<br>
  在 gen-board 上设置 theme 属性即可切换。可以与四种版式组合使用，无需重新请求模型。

- **竞速**　`sport`　用高对比的荧光绿和斜线强调速度感。<br>
  在 gen-board 上设置 theme 属性即可切换。可以与四种版式组合使用，无需重新请求模型。

- **经典**　`classic`　沿用基础样式，跟随系统深浅色。<br>
  在 gen-board 上设置 theme 属性即可切换。可以与四种版式组合使用，无需重新请求模型。

## 实时渲染

从第一段 JSON 到最后一次提交，控制画面何时出现、如何结束。

- **[对象输入](../src/element.ts)**　`board.update`　已有结构化数据时，直接预览或一次提交。<br>
  传入部分对象可预览。传入完整对象并指定 { final: true } 后，返回校验过的页面和警告。可用 board.flush 立即刷新。

- **[接收进度](../src/chat.ts)**　`data-received`　区分提问预览、日期占位和模型已返回的数据。<br>
  单组记录按已收到的有效数值计数。日期与提问的时间范围或 begin({ periods }) 对齐时，data-expected 给出总期数。重试或结束时清除进度。

- **[局部更新](../src/engine.ts)**　`DOM`　逐步补齐文字、图表和列表，保留没变化的内容。<br>
  按块比较内容，只更新变化的节点。稳定 ID 有助于重排时复用节点。部分组件提供骨架占位，正在写入的文字带光标。

- **[完成与确认](../src/stream.ts)**　`stream.finish`　收齐一轮输出后，用完整数据确认画面。<br>
  默认严格解析收到的 JSON。也可把后端校验后的完整对象传给 finish。流默认最多接收 262,144 个 UTF-16 单元，可用 maxChars 调整。

- **[取消与回滚](../src/element.ts)**　`stream.cancel`　断流或取消后，恢复到最近成功提交的页面。<br>
  支持 AbortSignal。每块画布同时只有一个写入流，新流会取消旧流，忽略迟到的片段。移除元素也会取消当前流。

- **[重新接收](../src/stream.ts)**　`stream.retry`　保留上次提交的结果，清空这轮未完成的输入。<br>
  收到 retry 事件时可从头传新内容。需要重发请求时，由接入应用发起网络重试。

- **[自动跟随](../src/engine.ts)**　`data-genui-scroll`　新内容出现时跟到底部，向上阅读时暂停。<br>
  把 data-genui-scroll 放在滚动容器上。未指定时使用父元素。流式绘制前距底部不足 80 像素时继续跟随。

## 数据与编辑

追问时复用同一页的记录，只改动需要更新的内容。

- **[本地追问与改数](../src/followup.ts)**　`planFollowUp`　在一组原始记录上改数字或换指标，保留原回答。<br>
  连续 3 至 12 期、同一单位的非负原值支持「把三月改成 168 个」「那增长率呢？」。聊天页可撤销最近的本地试算。时间或单位对不上会先提示，其他问题继续交给模型。

- **[新建与跳过](../src/page.ts)**　`new / skip`　新话题另起一页，简短回应可以保留原画面。<br>
  mode 为 new 时使用新数据，每页支持 1–10 个区块。传入 { skip: true } 保持已提交的页面。board.reset 可取消当前流并清空画布。

- **[增删和重排](../src/page.ts)**　`keep / replace`　按原序号保留或替换区块，重新安排阅读顺序。<br>
  在 update 的 blocks 数组中列出最终顺序，序号从 0 开始。省略旧块即删除，也能插入新块。无效的替换会尽量保留旧块并返回警告。

- **[按字段修改](../src/patch.ts)**　`board.patch`　只改一个标题、数值或列表中的一项。<br>
  为区块指定页内唯一的非空 id，最长 128 个字符。按 id 和路径更新已声明字段或已有数组下标，例如 /items/5/value。不能改根 id 或创建缺失的父对象。

- **[保留数据换图](../src/page.ts)**　`/type`　在七种兼容图表之间切换，沿用顺序和单位。<br>
  可切换折线、条形、柱状、环形、占比条、雷达和热力图。新图需要满足条数与数值要求。单独修改类型无法自动补全进度图的目标值。

- **[共享数据集](../src/data.ts)**　`datasets`　让多张图引用同一组数据，更新时保持一致。<br>
  用 dataRef 引用名称，数据集包含 items 和可选 unit。组件需支持绑定字段，不能重复提供已绑定的字段。更新时按名称整体替换。

- **[展开数据引用](../src/data.ts)**　`materializePage`　给只接受内联数据的渲染器准备一份完整页面。<br>
  将各个 dataRef 解析为对应的 items 和单位，输出不含命名数据集的页面。原快照保留数据引用。

- **[批量提交](../src/patch.ts)**　`patches`　将更新后的摘要与明细一起提交，失败时整批回滚。<br>
  支持将 datasets 和 patches 放在同一条指令中。依次应用修改，最终统一校验，任一图不兼容都会拒绝这次提交。筛选和求和由应用完成。

## 快照与历史

按需记录成功的修改，回到之前的版本。

- **[读取快照](../src/element.ts)**　`board.snapshot`　取出最近确认的完整画面，供下一次编辑使用。<br>
  返回可序列化的副本，不包含尚未提交的预览。board.boardTitle 可读取画布标题。

- **[撤销、重做与跳转](../src/history.ts)**　`BoardHistory`　从任意已记录版本重新查看或继续编辑。<br>
  成功提交后由应用调用 record。使用 undo、redo 或 checkout(index) 取出快照，再交给画布。默认最多保留 30 版，可设上限。回退后新建版本会替换后续分支。

- **[保存与恢复](../src/history.ts)**　`history.restore`　重开页面时恢复历史、当前位置和可重做的版本。<br>
  应用可将记录器序列化为 JSON，读取后用 restore 校验并恢复。库本身不写入浏览器存储，连续编辑演示使用当前标签页的 sessionStorage。

## 模型与工具

让模型输出结构化内容，或将画布接入已有的 Agent。

- **[接收事件流](../src/sse.ts)**　`consumeSSE`　读取服务端的 SSE 增量、重试和完成事件。<br>
  支持 delta、retry、done 事件，以及 Chat Completions 的 choices[0].delta.content 和 [DONE]。输入应当组成一个画布 JSON 对象。

- **[工具参数流](../src/sse.ts)**　`toolIndex`　只读取指定工具调用的参数，避免和正文混在一起。<br>
  确认工具名称后，向 consumeSSE 传入 toolIndex。按该序号收集 function.arguments 的片段。

- **[生成排版提示词](../src/presenter-prompt.ts)**　`presenterPrompt`　告诉模型有哪些组件、何时换页、何时在原图上改。<br>
  根据已注册组件生成中文提示词，含选图建议和输入格式。由应用传给模型，模型服务、鉴权和艺术构图选择由接入方安排。

- **[整理上下文](../src/page.ts)**　`pageText`　把现有画面和工具查到的资料提供给模型。<br>
  pageText 整理区块编号、ID、类型和数据集摘要。evidenceText 按长度预算整理工具参数和结果。精确计算仍需原始数据。

- **[整页工具](../src/tool.ts)**　`makeGenTool`　给 Agent 注册一项绘制完整页面的工具。<br>
  默认工具名 canvas_show。返回工具描述、输入 schema 和运行方法。从注册表获取组件定义，工具校验成功后返回摘要。

- **[编辑工具](../src/patch.ts)**　`makePatchTool`　让 Agent 对当前页提出字段或数据集修改。<br>
  默认工具名 canvas_patch。基于当前快照校验 patches 或 datasets，返回完整快照。应用决定何时提交和保存。

- **[服务端解析](../src/page.ts)**　`resolvePage`　在服务端合并新页、重排或局部修改。<br>
  传入模型对象和可选的当前快照，得到 mode、spec 和 warnings。跳过时返回 null。一个区块被分成几张图或两段时间线时，spec 里的区块会比模型写的多。resolveBlocks 可单独处理区块顺序引用。

## 应用接入与扩展

把画布放进应用，定义自己的组件和交互。

- **[接入对话消息](../src/chat.ts)**　`mountMessage`　在现有对话中嵌入一条可实时更新的回答。<br>
  从 sayfig/chat 导入 mountMessage。支持完整 JSON、分片和 SSE。可用 previewQuestion 先画出用户给出的数值或日期。图表类型和艺术风格可单独切换，用 controls 关闭内置工具栏。

- **[图片下载](../src/image.ts)**　`downloadPNG`　保存当前图表或整条回答，默认输出两倍分辨率的 PNG。<br>
  downloadPNG 在浏览器下载。toPNG 返回 Blob，适合交给消息附件接口。block 可指定区块 ID 或序号，省略时按阅读顺序导出全部内容。

- **[嵌入浏览器](../src/element.ts)**　`gen-board`　在原生网页或框架中使用同一个 Web Component。<br>
  客户端导入 sayfig/element 后嵌入 `<gen-board>`，在 React 等框架中可通过 ref 调用方法。使用 Shadow DOM 隔离样式。主入口 sayfig 可以在 Node 中加载，运行时无第三方依赖。

- **[自定义组件](../src/components.ts)**　`registerComponent`　把一条记录变成自己的图形，让它随输入生长。<br>
  定义 type、usage、schema 和 render，可提供 skeleton 和 empty。前后端分别注册。ctx.live 区分预览和提交，应用负责提供可信渲染函数并用 ctx.esc 转义文本。

- **[交互事件](../src/element.ts)**　`genui-ask`　接收追问、站内跳转和演示翻页事件。<br>
  监听 genui-ask 的 detail.q、genui-open 的 detail.path 和 canvas-slide 的 index、count。应用决定如何回答问题或处理路由。

- **[适配宿主样式](../src/styles.ts)**　`CSS`　调整画布底色、文字、链接、留白和区块间距。<br>
  通过 --bg、--fg、--tile、--line、--btn、--link 调整基础颜色，用 --board-padding 和 --board-gap 调整排版。基础样式支持深浅色和减少动效偏好。

- **[输入整理](../src/normalize.ts)**　`normalizeSpec`　修正常见模型格式偏差，减少因格式问题中断绘制。<br>
  支持部分字符串化数组、单块输入和数字字符串。折线图、柱状图、条形图和热力图里用 series 写了几组数时，每组画成一张图。时间线、步骤和路线图的条目把标题写成 label 时照常读取。normalizeBlock 可处理单个区块。数值记录超出图表容量时，resolvePage 会尝试换用能容纳全部记录的图表，超过 12 项的时间线分成两块。有一组没有记录或页面放不下时仍然整块拒收。

- **[严格校验](../src/tool.ts)**　`validateSpec`　提交前核对组件字段、数值范围、ID 和引用。<br>
  传入 { strict: true } 直接检查原始对象，返回错误列表。新建时可查看 warnings，区分被忽略的块和成功提交的内容。

## 使用范围

- 清单里的四项体验共用面包店示例。聊天中最近一轮只有一组符合条件的时间记录时，可以直接使用本轮数据。切换示例不会改写聊天内容。
- 「带入对话」只填入草稿。点击发送后才提交给模型。复制功能链接只带示例位置，不附带聊天数据。
- 阅读示例按七天设计，曲线最多容纳 130 个点。
- 「比较艺术构图」提供六种按数据选用的画法。「艺术构图示例」展示另外三种用自定义组件实现的阅读周报。
- 接入 Sayfig 库时，模型调用、数据查询、业务计算和跨设备保存由应用负责。Sayfig 接收结构化内容，负责绘制、更新与校验。
