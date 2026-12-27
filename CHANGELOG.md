# 版本记录

## 0.5.0-rc.5 · 候选版

- [功能清单](https://9963kk.github.io/sayfig/features/)按上一版的行为更新了说明。「折线图」「柱状图」写明一张图画一组数，几组数各用一张图。「时间线」写明一块放 12 项，13 至 24 项分成两块。「输入整理」列出现在能按原意读取的几种模型写法，以及仍然整块拒收的情况。「读懂问题」写明查询类提问保留文字。「服务端解析」提示返回的区块可能比模型写的多。「分层架构」的条目数改为与校验规则一致的「最多 8 个」。

## 0.5.0-rc.4 · 候选版

- 嵌入时可以[固定深浅色](docs/API.zh-CN.md#事件与外观)。给 `gen-board` 加 `scheme="light"` 或 `scheme="dark"`，或在 `mountMessage` 中传入 `scheme`。宿主页面不随系统切换时，系统为深色的读者不会再在白底上看到浅色的数字和行名。下拉菜单和导出的 PNG 随之固定。省略时仍跟随系统。文档补全了 11 个宿主颜色变量。
- 正文和重点提示保留编号列表写下的序号，从 3 开始的列表也从 3 数起。以 `#` 开头的行显示为小标题。链接地址可以带一层成对的括号，地址里的引号和尖括号不再被改写。括号不成对的链接保留原文，不再指向截短的地址。
- 新增 `npm run test:node` 和 `npm run test:browser`，改解析或计算时不必启动浏览器。持续集成按文件名查找测试，补上此前漏跑的 5 个文件，浏览器回归在独立工作流中运行。使用 snap 版 Chromium 时，测试、检查脚本和示例不再向 `/tmp` 留下浏览器配置目录。
- 每个版本在 [Releases](https://github.com/9963KK/sayfig/releases) 提供更新说明和构建好的压缩包，可以直接用 `npm install` 安装，不必先克隆仓库。推送版本标签后由 GitHub 打包发布。
- 提问只是查询天气或指标、回答里又没有能逐项核对的数值时，`understand` 和 `planAnswer` 返回 `text`，不再返回 `clarify`。对话界面不会再在一段正常的回答下方提示「请提供名称、数值和单位」。提问明确要求作图，或提问里自带的记录读不出来时，仍返回 `clarify` 并说明缺少什么。
- 在线示例的联网提示词要求查到当天的天气或空气质量后先给出一组关键数字，例如当前气温、最高、最低、湿度和 AQI，再写文字说明。此前模型偶尔只回一段文字。这条规则写在 `server/search.mjs`，不随 npm 包发布，自建服务可以照此调整自己的提示词。
- 模型的三种常见写法不再让整块图消失。一张折线图或柱状图里用 `series` 写了几组数时，例如一周的最高和最低气温，每组画成一张图并标出组名。时间线、步骤和路线图的条目把标题写成 `label` 时照常读取。时间线超过 12 项、不超过 24 项时分成前后两块，条目一个不少。有一组没有记录、页面放不下或条目本身有别的错误时，仍按原来的规则拒收。详见接口手册的[模型侧约定](docs/API.zh-CN.md#模型侧约定)。
- 新增[评测集](evals/README.md)。离线部分用 1393 条用例直接调用包的公开函数，覆盖数值的写法和问法、流程与关系、十类原文、模型回复的核对和不规范输出的处理，`npm run eval` 几秒钟跑完，不需要模型。在线部分有 265 个场景，把真实模型接在包前面，按通过率评分，保存的回复可以在改包之后重新评分。包暂时做不到的用例标为已知缺口，不算失败。

## 0.5.0-rc.3 · 候选版

- 在 `sayfig` 和 `sayfig/chat` 中加入 [`compareGroups`、`groupBlock` 和 `readingBlock`](docs/API.zh-CN.md#多组清单)。核对 3–6 组清单的交集、双向或单向差异、指定名称的归属和组间包含关系。`conditions` 按原顺序给出各组要满足的条件。`compareLists` 仍用于两份清单。
- [三种构图](docs/GROUPS.zh-CN.md)分别用织结、实心花瓣、边界表达归属。支持逐行预览、按名称追问、增删单项、追加一组、撤销和导出。部分交叉的组无法使用嵌套色块。
- [文字流](docs/CHAT.zh-CN.md#从文字流里读出多组清单)可显式传入 `format: 'text'`。默认仍接收 JSON。单个 `text` 块长度上限从 800 增至 6000 个 UTF-16 单元，以便保留长清单。文字流超限时取消本次写入。
- [四项试读](https://9963kk.github.io/sayfig/features/#evaluation/groups)分别检验找交集、看差异、查归属和看包含。[安装验证](docs/ITERATION.zh-CN.md)同时检查第三方应用收到的数据、可见标记及九张 PNG。候选版通过源码构建或压缩包安装。

## 0.5.0-rc.2 · 候选版

- [核对多处说法](docs/API.zh-CN.md#核对来源与更正)。应用可从 `sayfig` 或 `sayfig/chat` 引入 `compareSources` 和 `sourceBlock`。每处写法保留原始行号，明确的更正可以回到旧记录，出现分歧时不替读者判断哪一处更可信。
- [对位表与剪报栏](https://9963kk.github.io/sayfig/features/#read-sources/agreement-register-forms)支持逐条出现、联动核对、补充更正、撤销和 PNG。新增[第九组试读题](https://9963kk.github.io/sayfig/features/#evaluation/sources)。只给出记录时可以先选问题。
- [独立安装验证](docs/ITERATION.zh-CN.md)新增来源核对、半条更正、上下文追问与两种画法的位置检查。`npm run verify -- --output ./verified` 会留下本轮压缩包、六张 PNG 和校验结果。

## 0.5.0-rc.1 · 候选版

- 新增 [`compareRates` 与 `rateBlock`](docs/API.zh-CN.md#人数和比例)。逐组核对基数、人数与比例，保留并列和零分母，支持最高、最低与两项对照。浏览器可以在对开标尺和点线谱之间切换，按完整记录预览，修改原始人数后重新计算，导出 PNG。
- 对话和功能清单使用相同的[渠道与到场率示例](https://9963kk.github.io/sayfig/features/#read-rates/countrate-spread-forms)。同一组记录在提问和模型图表中重复出现时，合并对应图表，保留说明和其他指标。新增第八组[试读题](https://9963kk.github.io/sayfig/features/#evaluation/rates)。
- 加入[独立安装验证](docs/ITERATION.zh-CN.md)。在空项目内安装压缩包并校验三个公开入口、严格类型、流式更新与图片导出。打包时只构建库和浏览器脚本。示例站、大图和工程源文件留在源码仓库，已有 `sayfig`、`sayfig/chat` 和 `sayfig/element` 导入路径保持不变。

### 自 0.4.0 以来的其他改动

- [先确定要回答的问题](docs/UNDERSTAND.zh-CN.md)。`understand` 在可绘制的结果中提供 `goal`。输入框可以核对所需依据，部分材料在问题未明确时给出可选提问。第一轮即可突出流程回路、所属上级或直接联系。
- [同一份排期](https://9963kk.github.io/sayfig/features/#read-schedule/meeting-venue-overprint-pair)可以分别查时间重叠与会议室共用。调整记录默认前后对照，旧 `arcade` 链接按去向分组。新增 `wetOverlap`、`absent` 和日程调整限定 `change`。预览、换画法与追问复用同一份原文。

- [双清单对照](docs/EXPERIMENTS.zh-CN.md)可以找出同名项和各自独有项。套色拱窗按区域分组，对生叶谱逐项配对。支持逐行预览、核对出处、增删一项、撤销和下载双图。新增 `readList`、`compareLists`。
- 试读通过新题复核后，清单、条件和排期的建议可在对应功能条目中预览。由读者决定是否应用到对话。
- 功能清单增加[读图与审美](docs/EVALUATION.zh-CN.md)。在清单、条件、排期、流程、归属、依赖和增减七类任务中比较原文和两种构图，分开记录首次判断与选图偏好。用新题核对本次建议，支持查看原始证据和导出本地记录。新增 `startEvaluation` 和 `evaluate`。
- 多条件门廊逐项区分明确缺少和待确认。短时交叠保留比例并加菱形标记。修正竖排刻度受宿主页面边距影响、浅色背景下控件在深色系统中难辨认的问题。
- 聊天示例、项目首页和读图指南聚焦实际判断。文字校对从原文开始，明确查找词语和比较句子长度时仍可使用相应构图。

- [从原文到画面](docs/READING.zh-CN.md)支持日程、短文、发言、硬性条件、相对方位和更正记录。画布按完整原文逐条刷新，支持切换重点与构图、点图核对、局部修改和下载。
- 在功能清单里点「对照看」，可以用同一份原文换个问题，或为同一问题换一种画法。两图逐行同步，支持联动查看原句和下载双图。接入端可用 `alternateReading` 取得另一种读法。
- 主入口和聊天入口新增 `reading` 组件及 `planReading`、`readingEvidence`、`explainReading`、`planReadingFollowUp` 等接口。聊天与功能清单可共用同一份原文。已有客户端无需更改请求格式。

- [流程、层级与关系](docs/STRUCTURE.zh-CN.md)接入聊天和功能清单。根据问题和连接安排站点、水路、枝叶、嵌套色框、星座或织谱。保留不适合换画法的原图。
- `diagram` 支持 `structure`、节点入边 `via` 和对等联系 `directed: false`。流式画布按完整的节点和连接刷新，并提供 `data-nodes` 和 `data-edges`。
- 新增 `planStructureQuery`、`planStructureEdit` 等接口。支持高亮最短路径、展开整棵子树、追查间接依赖、插入步骤、调整多重归属和增删关系。可以下载单图、保留新一轮、回到上一轮。

- 聊天和[功能清单](https://9963kk.github.io/sayfig/features/)共用四项体验。用同一组记录换问法、比较构图、预览分段到达、改数和追问。旧示例链接会定位到清单内对应的内容。
- 新增 `planFollowUp` 和 `periodSummary`。在单组连续原值上本地改数、切换比较口径。聊天保留原回答，支持撤销最新的本地试算。
- 已知日期时，可以把连续的时间标签作为 `periods` 传给 `message.begin` 或 `message.consume`。日期只预留位置。返回的记录和预期不同时按实收数据重排。
- 风格菜单用当前数据预览适用的构图。聊天流式画布通过 `data-received` 与可选的 `data-expected` 标示进度。明确询问三种最高值时，`understand` 会返回同一组原值上的三项对照。

- 新增[一图三问](https://9963kk.github.io/sayfig/features/#period-comparison)和聊天中的本地对照图。通过 `comparePeriods`、`compareBases`、`periodFigure`、`mountComparison` 可比较原值、增量和增长率，查看计算依据并下载 PNG。
- 提问里只有日期区间和明确的作图意图时，`previewQuestion` 可先展示日期。山水图按确认的记录逐期填入点位。

- 新增 [构图比较](https://9963kk.github.io/sayfig/features/#composition) 和 `planComposition`。同一组数据可并排比较六种构图、隐去数字、逐条播放并下载单张 PNG。加入正负织带、精确点位和两种读图试题。
- 对话端可开启 `composition.auto` 和 `previewQuestion`。完整的提问数据可在请求发出前预览。模型回复按帧更新，去掉 JSON 逐字等待，保留真实联网进度。

- 增加 `calculateMetric`、`planAnswer` 和消息的可选 `context`。按原值、相邻增量、增长率分别比较，保留计算依据和原始记录。可在本地更换口径。
- 对照[同一组销量](https://9963kk.github.io/sayfig/features/#understand/change)，修改三月后查看受影响的两期和新的最高值。可在原始走势上标出增量最大的月份，也可以按指定起止时期、涨跌方向或持平情况查看结果。
- 新建图形超过容量时不再裁掉末尾记录。校验、图表菜单和艺术构图共用关系约束。流式预览等数值完整后再画，份额和最高点等提交后再标。

- 新增 `understand` 和交互示例。完整的文字回答可以在本地补图，保留数据来源和选图依据。

- 新增浏览器入口 `sayfig/chat` 和独立脚本。通过 `mountMessage` 在单条消息中流式绘制、切换图表与艺术风格。
- 新增 `toPNG` 和 `downloadPNG`，支持导出单张图或整条回答。提供原生网页和机器人接入示例。
- 统一使用 Sayfig 说画名称和 01 号圆弧 S。加入中英文项目介绍与离线演示。示例用同一条骑行数据流绘制花束和轨迹。
- 包名及导入入口为 `sayfig` 与 `sayfig/element`。补充标识一致性和离线介绍页的测试。

## 0.4.0

加入连续阅读、看板、杂志和幻灯片四种版式。可在渲染中切换版式，保留当前数据和快照。

## 0.3.0

提供五套主题、23 种内置组件，支持兼容图表之间的类型切换。

## 0.2.0

支持稳定区块 ID、数据集、字段修改和历史恢复。
