import { COMPONENTS, CANVAS_LAYOUTS, CANVAS_THEMES } from '../../dist/index.js';
import { weekdays } from '../art/garden.mjs';

export const week = [12, 18, 9, 23, 15, 28, 21];
const amounts = (labels, values) => labels.map((label, i) => ({ label, value:values[i] }));
const reading = amounts(weekdays, week);
const channels = amounts(['搜索','推荐','广告','直接访问'], [480,300,240,180]);
const hero = { title:'一周阅读', value:126, unit:'页', text:'读得最多的一天是周六，共 28 页。' };
export const report = { blocks:[
  { type:'hero', ...hero }, { type:'trend', items:reading, unit:'页' }
] };

export const sections = [];
function group(id, name, note, rows) {
  sections.push({id, name, note, rows});
}

// Ordered by the work a reader does with one answer. Keep stable ids for links.
features('conversation','数值与时间','改动一笔销量，沿着四项看它怎样影响图和结论。',[
  ['understand','读懂问题','understand','同一组记录，换个问法，看该比原值、增量还是增长率。','在对话里输入问题和完整记录，发送前可核对读图重点与依据。问「增长最快」时可以选择比较增量还是增长率。遇到缺期或单位不一致会提示核对。只是查天气这类实况、回答里又没有能逐项核对的数值时保留文字，不要求补充数据。','understand'],
  ['composition','比较艺术构图','planComposition','隐去数字，看山脊、花心、色块和织带能否讲清差别。','接着用上一步选定的比较口径，按单位和顺序筛选六种艺术构图。可放大、试读和下载 PNG。使用本轮原值时，点「应用到原图」只修改对应图形。','composition'],
  ['stream','边回答边画','mountMessage.begin','看每条记录落到画布上，试试中途停止和恢复。','实时生成时，画布只使用已收到的完整数值。比较增长率时，收到第二期才能画第一道织带。提问已经给出的日期可以先排好位置。下面用本地数据模拟分片，取消后恢复上次的完整图。','stream'],
  ['period-comparison','一图三问','mountComparison','改一个数，看原值、增量和增长率怎么变，再用新数据追问。','多轮交互与编辑支持点击日期核对计算，拉齐起点比较增长率。在聊天里可以把试算保留为新一轮，接着问「那增长率呢？」。','period-view']
]);

features('connections','流程、层级与关系','跟着一篇稿件看流转，从一张目录找归属，再顺着连线看谁和谁协作。打开一项，换种画法，试着追问或改动一处。',[
  ['map-flow','分岔与回路','diagram · flow','一篇稿件退修后，要回到哪一步？','线路上的箭头指向下一步，虚线标出返工。水路长卷保留分流和汇合。在排版与付印之间加一道校对，或看不同工单如何汇合到回访。','structure-flow'],
  ['map-tree','层级与归属','diagram · tree','插画由哪个组负责？它和谁同属一组？','顺着枝干找上级，或沿嵌套色框看成员。「移动成员」会带走它的下级。选「增加归属」可保留原组，图中会同时连出两条线。','structure-tree'],
  ['map-network','协作与依赖','diagram · network','编辑收到谁的稿件，又和谁合作？','有箭头的线表示方向，无箭头表示对等联系。星座连线适合沿线找人，关系织谱把多条联系逐行展开。可以沿服务依赖追问，分别查看直接依赖和经过多步的间接依赖。','structure-network']
]);

features('readings','从原文到画面','粘贴原文，先选要核对的问题。点「对照看」，可以比较两个问题用到的证据，也能用两种画法回答同一个问题。点图可核对原句，还能逐行播放、带入对话或下载双图。',[
  ['read-groups','哪些功能恰好在两端出现？','compareGroups · groupBlock','三端都有搜索。网页端和桌面端都有导出。找「恰好两端」时，该把哪一个算进去？','数实心花瓣看一项出现于几组，沿着织谱查它属于谁。用「指定组别」对比两端的差异。再试「版本包含关系」，给审阅版加上批注，看看为什么色块不能再嵌套。','groups'],
  ['read-sources','三份通知，哪一处不同？','compareSources · sourceBlock','官网和邀请函写着周五，海报写着周六。三处说法能确定日期吗？','对位表逐行核对来源。剪报栏把相同写法归在一起。补充海报的更正，看看周六那条记录去了哪里。','sources'],
  ['read-rates','下单的人多，转化率就高吗？','compareRates · rateBlock','甲有 60 人下单，乙有 20 人。把访问人数也放进图里，看看谁的转化率更高。','人数看规模，比例看每组自己的分母。用对开标尺或点线谱分开比较。试着只改乙的访问人数，再看哪一边会变。也可用报名和到场记录。','rates'],
  ['read-lists','新版多了什么？','compareLists','两份清单叠在一起，哪些名称只在一边出现？','比较清单或名单时，同名项归在一起，各自列出的项目留在两侧。点名称可核对原文和位置。','reading-lists'],
  ['read-revisions','周三发的通知，周几开幕？','revisionChain','公告发布日期、原定日期和更正日期各有各的位置。','撕页日历对照各版安排，红笔校勘标出更正前后。需要同一事件和明确的更正关系。单凭两种说法出现的顺序，无法判定哪个有效。','reading-revision'],
  ['read-directions','从书店看，广场在哪边？','directionsOf','先读每一对地点的方向。换个参照点，看看哪些方位可以反过来读。','罗盘只给出方向，不用长短暗示距离。路牌逐条列出原文位置关系，换参照点时只看直接写出的关系。路线、远近和步行时间需要补充资料。','reading-direction'],
  ['read-options','放映会可以选哪一间？','checkOptions','哪家有投影，哪家明确没有，哪家还得问？','切换「符合条件」「明确缺少」「待确认项」。逐格核实条件时，问号表示证据不足，横线表示原文明确写了没有。','reading-options'],
  ['read-schedule','哪间会议室被重复预订了？','planReading','三场会议在时间上有重叠，只有两场用了同一间会议室。','先查哪段时间共用会议室，再切到「时间重叠」对照。斜纹只标出符合当前条件的时段。试着把版本复盘调到 10:00，核对冲突是否解除。','reading'],
  ['read-voices','谁的意见有前提？','planReadingFollowUp','读阅览室的三条发言，分开看愿望、顾虑和附条件的同意。','同一位发言人沿用同一剪影。页边批注只标出能在原话里找到的条件，保留发言顺序。能看出哪些话有前提，无法据此判定方案是否通过。','material'],
  ['read-passage','按原词校对文字','materialBlock','打开入场通知，查一查「登记」写在哪几句。','默认保留原文。按需查找原词或比较字数，计数不代表重要性。','reading-figure']
]);

features('evaluation','读图与审美','先看能不能判断对，再看喜欢哪种画法。可以直接读原文。',[
  ['evaluation','换种构图，更好读吗？','evaluate','拿原文和两种画法做一次比较。','可试多组交集、来源分歧、人数与转化率、清单异同、排期、条件、流程、归属、依赖和数值增减。只用内置题目。结果留在本页，不影响聊天。','evaluation']
]);

const views = {
  route:{name:'一线读完',question:'一周读了多少页？',caption:'每读一页，沿曲线画一个点。用颜色区分每天的阅读量。'},
  flowers:{name:'一周花事',question:'哪天读得最多？',caption:'一天一朵花，一页一片花瓣。花心标出当天读了几页。'},
  mosaic:{name:'七日构成',question:'周末读了几成？',caption:'色块面积与阅读量成正比，两块红色代表周六和周日。'}
};
const art = [
  ['route','地图绘制','沿着圆点，读出七天的累计页数。'],
  ['flowers','植物图谱','比较七朵花的大小，找出读得最多的一天。'],
  ['mosaic','几何抽象','看红色面积，读出周末占比。']
];
group('art','艺术构图示例','同一周的阅读记录，三种自定义画法。', art.map(([id, key, summary]) => ({
  id, name:views[id].name, key, summary, detail:views[id].question + ' ' + views[id].caption,
  kind:'art', source:id==='mosaic'?'demo/art/mosaic.mjs':'demo/art/garden.mjs'
})));

function block(id, name, summary, detail, props) {
  const {schema} = COMPONENTS.find(c => c.type === id);
  const {properties, required} = schema;
  const optional = Object.keys(properties).filter(k => !required.includes(k));
  const fields = ['必填 ' + required.join('、')];
  if (optional.length) fields.push('可选 ' + optional.join('、'));
  for (const [key, field] of Object.entries(properties)) {
    if (field.type !== 'array') continue;
    const nested = field.items.required;
    fields.push(key + ' ' + field.minItems + '–' + field.maxItems + ' 项' +
      (nested?.length ? '，每项需 ' + nested.join('、') : ''));
  }
  return { id, name, key:id, summary, detail, kind:'component', fields, spec:{blocks:[{type:id, ...props}]} };
}

group('charts','数据图表','看趋势、比较数量、拆分占比，或跟踪目标进度。',[
  block('trend','折线图','沿时间顺序看变化，找出高点和低点。','按传入顺序连线，至少需要两个有效点。适合逐日更新的阅读记录或气温。一张图画一组数。最高和最低气温这样的两组各用一张图，模型写成 series 时会自动分开，并在说明里标出组名。',{items:reading,unit:'页'}),
  block('chart','横向条形图','比较不同渠道的人数，保留完整的类别名。','条长表示数量。按原顺序绘制，需要排名时请先对数据排序。',{items:channels,unit:'人'}),
  block('columns','柱状图','看每月的净增减，正负值分列在零线上下。','同一单位的离散数值可以直接比较。把单位放在 unit 中，数值用数字。今年和去年这样的两组各用一张图，组名写在标题里。',{items:amounts(['一月','二月','三月','四月','五月'],[42,-16,31,53,-8]),unit:'人'}),
  block('donut','环形图','把总数拆成几部分，看每部分占多少。','每项必须非负。提供原始数值即可，合计为零时不展示占比。',{items:channels,unit:'人'}),
  block('segments','占比条','在一行里看构成，给周报留出更多空间。','以分段的长度表示占比，图例列出各项。使用非负数，合计为零时不展示占比。',{items:amounts(['工作日','周末'],[77,49]),unit:'页'}),
  block('radar','雷达图','用同一把尺子比较多个维度的得分。','各维度需为非负数。可用正数 max 设统一上限，超过上限时自动扩展。',{max:100,items:amounts(['构图','节奏','配色','标注','可读性'],[95,73,88,65,90])}),
  block('heatmap','热力图','按七格一行读出连续多天的活动强度。','每格对应一条记录，按输入顺序排列。对齐自然周时，请先在应用里处理缺失日期。',{items:[...week,18,15,4,13,23,29,10].map((value,i)=>({label:'第 '+(i+1)+' 天',value})),unit:'页'}),
  block('progress','目标进度','对照计划，查看各项任务完成了多少。','每一项都需要非负的完成值和大于零的目标值。各项可以设不同目标。',{unit:'页',items:[{label:'本周',value:126,target:150},{label:'本月',value:368,target:500}]})
]);

group('content','图文与交互','把结论、上下文、来源和后续操作放在一起。',[
  block('hero','主结论','用一个大数字或简短答案开篇。','适合天气、总量和摘要。标题必填，推荐放在页面首位。可加眉题、单位和一句解释。',hero),
  block('stats','指标组','并排读总量、天数和日均值。','每个指标可单独标注单位或注解，也能共用区块单位。汇总值由应用提供。',{items:[{label:'累计页数',value:126,unit:'页'},{label:'阅读天数',value:7,unit:'天'},{label:'日均',value:18,unit:'页'}]}),
  block('heading','小标题','给长回答分节，提示下一段的内容。','最多 60 个字符。用演示版式时，小标题跟随下一块内容一起翻页。',{text:'周末读了哪些书？'}),
  block('text','正文','用短段落、列表和链接补足背景。','最多 6,000 个字符。支持简化的 Markdown，包括加粗、行内代码、链接、项目符号列表、编号列表，以及用 # 开头的小标题。',{text:'周末共读了 **49 页**。\n- 周六读了 28 页\n- 周日读了 21 页'}),
  block('callout','重点提示','把最值得留意的一句话单独标出。','正文最多 300 个字符。tone 可用 info、tip 或 warn 表示信息、建议或提醒。',{tone:'tip',text:'只差 24 页就能完成每周 150 页的目标。'}),
  block('cards','卡片列表','罗列项目、文章或参考资料，附上入口。','每张卡可加副标题、正文、标签和链接。站内路径交给应用处理，外部 HTTP(S) 链接在新标签页打开。',{items:[{title:'一周花事',tag:'植物图谱',body:'把一天的页数画成一朵花。'},{title:'七日构成',tag:'几何抽象',body:'每一块的面积都对应当天页数。'}]}),
  block('reading','原文与读法','按人数与比例、日程、清单、短文、发言、选项、方位或更正记录逐条核对。','subject 决定如何核对原文，lens 选择重点，form 选择支持这一重点的构图。这里用矩阵检查场馆设备。',{subject:'options',requirements:['投影','白板'],lens:'gaps',form:'matrix',items:[{text:'甲馆：没有投影，白板待确认。'},{text:'乙馆：有投影和白板。'},{text:'丙馆：有投影，没有白板。'}]}),
  block('quote','引文','保留原话，标明出处和原文链接。','适合摘录访谈或文章。引文最多 300 个字符，可附来源名称和链接。',{text:'一边回答，一边成画。',source:'Sayfig 说画',link:'https://github.com/9963KK/sayfig'}),
  block('svg','SVG 插图','绘制常规图表难以表达的示意图。','接受最多 8,000 个字符的 SVG，可加图注。仅保留允许的基础图形、路径和文字等元素，过滤脚本、事件属性和外部引用。',{svg:'<svg viewBox="0 0 340 92"><circle cx="62" cy="46" r="40" fill="#ff391c"/><path d="M108 6H188V86Q108 86 108 6" fill="#182bdd"/><rect x="194" y="6" width="38" height="80" fill="#ffca12"/><path d="M238 86H318V6Z" fill="#049552"/></svg>',caption:'圆、四分之一圆、矩形和三角形'}),
  block('actions','追问与导航','让读者继续提问，或打开站内页面。','按钮用 ask 传出问题，用 open 传出站内路径。点击下方按钮查看事件内容，示例不会发起请求。',{items:[{label:'只看周末',ask:'周末读了多少页？'},{label:'打开周报',open:'/reading/week/'}]})
]);

group('structure','结构与流程','比较多个方案，梳理时间顺序，解释系统如何运作。',[
  block('compare','对比表','把多个选项按相同维度逐行比较。','每行填写维度名称和对应的值，values 的顺序要和列标题一致。',{columns:['周六','周日'],rows:[{label:'页数',values:['28 页','21 页']},{label:'书目',values:['城市建筑','自然笔记']}]}),
  block('timeline','时间线','按时间讲述经历、历史和版本变化。','每条记录都要有时间和标题。按原顺序展示，适合把最近发生的事放在前面。一块放 12 项，13 至 24 项会分成前后两块，条目和顺序不变。',{items:[{when:'周日',title:'自然笔记',detail:'完成本周最后 21 页。'},{when:'周六',title:'城市建筑',detail:'读了 28 页，创下本周单日最高。'}]}),
  block('steps','编号步骤','讲清如何完成一项操作。','按输入顺序连续编号，每步可以补充一段说明。',{items:[{title:'提出问题',detail:'这周一共读了多少页？'},{title:'选择构图',detail:'沿路线逐日增加标记。'},{title:'核对结果',detail:'数值与七天的累计页数一致。'}]}),
  block('roadmap','路线图','按阶段规划项目，标出关键节点。','每个阶段都有标题，可再写时间和说明。适合阶段较少、需要顺序阅读的计划。',{items:[{title:'选题',when:'周一'},{title:'绘制',when:'周三'},{title:'试读',when:'周五'}]}),
  block('diagram','流程图与关系图','给出节点和连线，自动排列系统或数据流。','节点用 id 连接。可选向右或向下排布、连线文字、分组和主节点。',{direction:'right',nodes:[{id:'a',label:'模型'},{id:'b',label:'Sayfig',kind:'main'},{id:'c',label:'画布'}],edges:[{from:'a',to:'b',label:'JSON'},{from:'b',to:'c'}]}),
  block('layers','分层架构','从上到下说明每一层的职责。','每层写名称和最多 8 个条目，还能添加备注。适合说明系统由哪些部分组成。',{layers:[{name:'界面',items:['对话','画布']},{name:'渲染',items:['布局','组件','主题']},{name:'输入',items:['模型输出','工具结果']}]})
]);

const layoutNote = {
  flow:'默认版式。适合从头读到尾的回答，按原顺序呈现标题和正文。',
  dashboard:'按可用宽度排成一列或两列。只有一组数列且至少有两项有效数值时，提交后补充最高、平均和最低值。',
  magazine:'通过刊头、分节和图注建立阅读顺序。含 2–12 条数据的数列在提交后附上明细。',
  slides:'把小标题与后续内容分成一页，操作按钮跟随前一块。聚焦画布后可按左右键翻页，也可以调用 goToSlide 并监听 canvas-slide。'
};
group('layouts','页面版式','调整区块的排列方式。四个预览共用同一份阅读周报。',CANVAS_LAYOUTS.map(({id,name,hint,icon})=>({
  id, name, key:id, kind:'layout', icon, summary:hint+'。', detail:layoutNote[id], spec:report
})));

const themes = {
  alpine:'青绿山景，配合浅色背景和暖色点缀。',
  folio:'米色纸底、朱红日轮和黑色曲线。',
  orbit:'以深色星空和轨道纹样衬托亮色数据。',
  sport:'用高对比的荧光绿和斜线强调速度感。',
  classic:'沿用基础样式，跟随系统深浅色。'
};
group('themes','外观主题','主题控制颜色、字形和装饰。换主题会保留数据与构图。',CANVAS_THEMES.map(({id,name,colors})=>({
  id, name, key:id, kind:'theme', colors, summary:themes[id],
  detail:'在 gen-board 上设置 theme 属性即可切换。可以与四种版式组合使用，无需重新请求模型。',spec:report
})));
// 为每项行为指明实际入口。示例、版式和主题不计入内置组件。
function features(id,name,note,rows) {
  group(id,name,note,rows.map(([id,name,key,summary,detail,source])=>({
    id,name,key,summary,detail,source:'src/'+source+'.ts',kind:'api'
  })));
}

features('streaming','实时渲染','从第一段 JSON 到最后一次提交，控制画面何时出现、如何结束。',[
  ['object','对象输入','board.update','已有结构化数据时，直接预览或一次提交。','传入部分对象可预览。传入完整对象并指定 { final: true } 后，返回校验过的页面和警告。可用 board.flush 立即刷新。','element'],
  ['received','接收进度','data-received','区分提问预览、日期占位和模型已返回的数据。','单组记录按已收到的有效数值计数。日期与提问的时间范围或 begin({ periods }) 对齐时，data-expected 给出总期数。重试或结束时清除进度。','chat'],
  ['increment','局部更新','DOM','逐步补齐文字、图表和列表，保留没变化的内容。','按块比较内容，只更新变化的节点。稳定 ID 有助于重排时复用节点。部分组件提供骨架占位，正在写入的文字带光标。','engine'],
  ['commit','完成与确认','stream.finish','收齐一轮输出后，用完整数据确认画面。','默认严格解析收到的 JSON。也可把后端校验后的完整对象传给 finish。流默认最多接收 262,144 个 UTF-16 单元，可用 maxChars 调整。','stream'],
  ['abort','取消与回滚','stream.cancel','断流或取消后，恢复到最近成功提交的页面。','支持 AbortSignal。每块画布同时只有一个写入流，新流会取消旧流，忽略迟到的片段。移除元素也会取消当前流。','element'],
  ['retry','重新接收','stream.retry','保留上次提交的结果，清空这轮未完成的输入。','收到 retry 事件时可从头传新内容。需要重发请求时，由接入应用发起网络重试。','stream'],
  ['follow','自动跟随','data-genui-scroll','新内容出现时跟到底部，向上阅读时暂停。','把 data-genui-scroll 放在滚动容器上。未指定时使用父元素。流式绘制前距底部不足 80 像素时继续跟随。','engine']
]);

features('editing','数据与编辑','追问时复用同一页的记录，只改动需要更新的内容。',[
  ['follow-up','本地追问与改数','planFollowUp','在一组原始记录上改数字或换指标，保留原回答。','连续 3 至 12 期、同一单位的非负原值支持「把三月改成 168 个」「那增长率呢？」。聊天页可撤销最近的本地试算。时间或单位对不上会先提示，其他问题继续交给模型。','followup'],
  ['new-page','新建与跳过','new / skip','新话题另起一页，简短回应可以保留原画面。','mode 为 new 时使用新数据，每页支持 1–10 个区块。传入 { skip: true } 保持已提交的页面。board.reset 可取消当前流并清空画布。','page'],
  ['reorder','增删和重排','keep / replace','按原序号保留或替换区块，重新安排阅读顺序。','在 update 的 blocks 数组中列出最终顺序，序号从 0 开始。省略旧块即删除，也能插入新块。无效的替换会尽量保留旧块并返回警告。','page'],
  ['patch','按字段修改','board.patch','只改一个标题、数值或列表中的一项。','为区块指定页内唯一的非空 id，最长 128 个字符。按 id 和路径更新已声明字段或已有数组下标，例如 /items/5/value。不能改根 id 或创建缺失的父对象。','patch'],
  ['switch','保留数据换图','/type','在七种兼容图表之间切换，沿用顺序和单位。','可切换折线、条形、柱状、环形、占比条、雷达和热力图。新图需要满足条数与数值要求。单独修改类型无法自动补全进度图的目标值。','page'],
  ['dataset','共享数据集','datasets','让多张图引用同一组数据，更新时保持一致。','用 dataRef 引用名称，数据集包含 items 和可选 unit。组件需支持绑定字段，不能重复提供已绑定的字段。更新时按名称整体替换。','data'],
  ['materialize','展开数据引用','materializePage','给只接受内联数据的渲染器准备一份完整页面。','将各个 dataRef 解析为对应的 items 和单位，输出不含命名数据集的页面。原快照保留数据引用。','data'],
  ['atomic','批量提交','patches','将更新后的摘要与明细一起提交，失败时整批回滚。','支持将 datasets 和 patches 放在同一条指令中。依次应用修改，最终统一校验，任一图不兼容都会拒绝这次提交。筛选和求和由应用完成。','patch']
]);

features('history','快照与历史','按需记录成功的修改，回到之前的版本。',[
  ['snapshot','读取快照','board.snapshot','取出最近确认的完整画面，供下一次编辑使用。','返回可序列化的副本，不包含尚未提交的预览。board.boardTitle 可读取画布标题。','element'],
  ['undo','撤销、重做与跳转','BoardHistory','从任意已记录版本重新查看或继续编辑。','成功提交后由应用调用 record。使用 undo、redo 或 checkout(index) 取出快照，再交给画布。默认最多保留 30 版，可设上限。回退后新建版本会替换后续分支。','history'],
  ['restore','保存与恢复','history.restore','重开页面时恢复历史、当前位置和可重做的版本。','应用可将记录器序列化为 JSON，读取后用 restore 校验并恢复。库本身不写入浏览器存储，连续编辑演示使用当前标签页的 sessionStorage。','history']
]);

features('models','模型与工具','让模型输出结构化内容，或将画布接入已有的 Agent。',[
  ['sse','接收事件流','consumeSSE','读取服务端的 SSE 增量、重试和完成事件。','支持 delta、retry、done 事件，以及 Chat Completions 的 choices[0].delta.content 和 [DONE]。输入应当组成一个画布 JSON 对象。','sse'],
  ['tool-stream','工具参数流','toolIndex','只读取指定工具调用的参数，避免和正文混在一起。','确认工具名称后，向 consumeSSE 传入 toolIndex。按该序号收集 function.arguments 的片段。','sse'],
  ['prompt','生成排版提示词','presenterPrompt','告诉模型有哪些组件、何时换页、何时在原图上改。','根据已注册组件生成中文提示词，含选图建议和输入格式。由应用传给模型，模型服务、鉴权和艺术构图选择由接入方安排。','presenter-prompt'],
  ['context','整理上下文','pageText','把现有画面和工具查到的资料提供给模型。','pageText 整理区块编号、ID、类型和数据集摘要。evidenceText 按长度预算整理工具参数和结果。精确计算仍需原始数据。','page'],
  ['show-tool','整页工具','makeGenTool','给 Agent 注册一项绘制完整页面的工具。','默认工具名 canvas_show。返回工具描述、输入 schema 和运行方法。从注册表获取组件定义，工具校验成功后返回摘要。','tool'],
  ['patch-tool','编辑工具','makePatchTool','让 Agent 对当前页提出字段或数据集修改。','默认工具名 canvas_patch。基于当前快照校验 patches 或 datasets，返回完整快照。应用决定何时提交和保存。','patch'],
  ['resolve','服务端解析','resolvePage','在服务端合并新页、重排或局部修改。','传入模型对象和可选的当前快照，得到 mode、spec 和 warnings。跳过时返回 null。一个区块被分成几张图或两段时间线时，spec 里的区块会比模型写的多。resolveBlocks 可单独处理区块顺序引用。','page']
]);

features('integration','应用接入与扩展','把画布放进应用，定义自己的组件和交互。',[
  ['chat-message','接入对话消息','mountMessage','在现有对话中嵌入一条可实时更新的回答。','从 sayfig/chat 导入 mountMessage。支持完整 JSON、分片和 SSE。可用 previewQuestion 先画出用户给出的数值或日期。图表类型和艺术风格可单独切换，用 controls 关闭内置工具栏。','chat'],
  ['png','图片下载','downloadPNG','保存当前图表或整条回答，默认输出两倍分辨率的 PNG。','downloadPNG 在浏览器下载。toPNG 返回 Blob，适合交给消息附件接口。block 可指定区块 ID 或序号，省略时按阅读顺序导出全部内容。','image'],
  ['embed','嵌入浏览器','gen-board','在原生网页或框架中使用同一个 Web Component。','客户端导入 sayfig/element 后嵌入 <gen-board>，在 React 等框架中可通过 ref 调用方法。使用 Shadow DOM 隔离样式。主入口 sayfig 可以在 Node 中加载，运行时无第三方依赖。','element'],
  ['custom','自定义组件','registerComponent','把一条记录变成自己的图形，让它随输入生长。','定义 type、usage、schema 和 render，可提供 skeleton 和 empty。前后端分别注册。ctx.live 区分预览和提交，应用负责提供可信渲染函数并用 ctx.esc 转义文本。','components'],
  ['events','交互事件','genui-ask','接收追问、站内跳转和演示翻页事件。','监听 genui-ask 的 detail.q、genui-open 的 detail.path 和 canvas-slide 的 index、count。应用决定如何回答问题或处理路由。','element'],
  ['styling','适配宿主样式','CSS','调整画布底色、文字、链接、留白和区块间距。','通过 --bg、--fg、--tile、--line、--btn、--link 调整基础颜色，用 --board-padding 和 --board-gap 调整排版。基础样式支持深浅色和减少动效偏好。','styles'],
  ['normalize','输入整理','normalizeSpec','修正常见模型格式偏差，减少因格式问题中断绘制。','支持部分字符串化数组、单块输入和数字字符串。折线图、柱状图、条形图和热力图里用 series 写了几组数时，每组画成一张图。时间线、步骤和路线图的条目把标题写成 label 时照常读取。normalizeBlock 可处理单个区块。数值记录超出图表容量时，resolvePage 会尝试换用能容纳全部记录的图表，超过 12 项的时间线分成两块。有一组没有记录或页面放不下时仍然整块拒收。','normalize'],
  ['validation','严格校验','validateSpec','提交前核对组件字段、数值范围、ID 和引用。','传入 { strict: true } 直接检查原始对象，返回错误列表。新建时可查看 warnings，区分被忽略的块和成功提交的内容。','tool']
]);

export const notes = [
  '清单里的四项体验共用面包店示例。聊天中最近一轮只有一组符合条件的时间记录时，可以直接使用本轮数据。切换示例不会改写聊天内容。',
  '「带入对话」只填入草稿。点击发送后才提交给模型。复制功能链接只带示例位置，不附带聊天数据。',
  '阅读示例按七天设计，曲线最多容纳 130 个点。',
  '「比较艺术构图」提供六种按数据选用的画法。「艺术构图示例」展示另外三种用自定义组件实现的阅读周报。',
  '接入 Sayfig 库时，模型调用、数据查询、业务计算和跨设备保存由应用负责。Sayfig 接收结构化内容，负责绘制、更新与校验。'
];
