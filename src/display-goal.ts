import type { Analysis, Focus } from './metrics.js';

/** What the reader can establish from a drawing. This is deliberately
 * independent of the chart type, visual style and the model's explanation. */
export type DisplayGoal={label:string;question:string;evidence:string};
const goals={
  steps:['操作顺序','按什么顺序完成这些步骤？','核对原文给出的连续序号和动作。'],
  timeline:['事件顺序','每个时间点发生了什么？','把原文的日期和对应事件放在一起。'],
  flow:['步骤与去向','每一步接下来去哪里？','沿明确的连接方向核对分支条件、去向和回路。'],
  tree:['层级归属','每一项归属于谁？','按原文给出的上下级关系或缩进逐层核对。'],
  network:['直接关系','哪些对象直接相连？','逐条核对关系两端、方向和名称。间接相连不代表直接关系。'],
  share:['整体占比','各项分别占整体的多少？','把同一整体的明细加总，每项除以总量，合计行不重复计算。'],
  metrics:['各项指标','各个指标当前是多少？','逐项保留数值和单位，单位不同的指标不直接排名。'],
  progress:['目标进度','每一项离目标还有多远？','把各项实际值与各自的目标值对照。'],
  trend:['变化趋势','数值随时间或顺序如何变化？','保留同一指标的顺序，逐项核对原值。'],
  compare:['比较大小','各项数值相差多少？','同一单位下按原值比较，保留并列项。'],
  maxima:['原值、增量和增长率','原值、增量和增长率分别在哪一期最高？','原值比较当期数值，增量比较相邻差值，增长率用差值除以上期值。']
} as const;
export function displayGoal(task:keyof typeof goals):DisplayGoal{
  const [label,question,evidence]=goals[task];
  return {label,question,evidence};
}

export function valueGoal(q:string,trend:boolean,minimum:boolean):DisplayGoal{
  const goal=displayGoal(trend?'trend':'compare');
  if(!minimum&&!/最[高大多]|峰值|最高点|highest|largest|maximum/i.test(q))return goal;
  const label=minimum?'最低值':'最高值';
  return {label:(trend?'走势与':'')+label,question:'哪一项的原值'+(minimum?'最低':'最高')+'？',
    evidence:'直接比较同一单位的原始数值，保留并列项。'};
}
export function trendOnly(q:string){
  return /趋势|走势|趋势图|折线|trend/i.test(q)&&
    !/最|峰值|谷底|并列|哪些|哪几|哪一|哪个|持平|为正|为负|\b(?:highest|lowest|minimum|maximum|largest|smallest)\b/i.test(q);
}
export function changeGoal(a:Analysis,focus?:Focus,q=''):DisplayGoal{
  const term=a.metric==='growthRate'?'增长率':a.unit==='个百分点'?'百分点变化':'增量';
  if(a.interval)return {label:'区间'+term,question:'从'+a.interval.from+'到'+a.interval.to+'的'+term+'是多少？',evidence:a.formula};
  if(trendOnly(q))return {label:term+'趋势',question:'各期'+term+'如何变化？',evidence:a.formula};
  const question=focus==='negative'?'哪些期出现下降？':focus==='positive'?'哪些期有增长？':
    focus==='zero'?'哪些期与上期持平？':focus==='smallestDrop'?'哪一期下降最少？':
    focus==='smallestRise'?'哪一期增长最少？':
    /下降|减少|下滑|下跌|降幅|跌幅|少卖/.test(q)?'哪一期下降'+(/最[少小]/.test(q)?'最少':'最多')+'？':
    '哪一期的'+term+(focus==='lowest'?'最低':'最高')+'？';
  return {label:term,question,evidence:a.formula};
}

// An observed series can support a separate request to show the trend.
// The series alone cannot establish a cause or a future observation.
function explanationOnly(q:string){
  if(!q||/画出|画一|画个|绘制|作图|可视化|用.{0,6}图|展示.{0,6}(?:趋势|变化|对比)|对比.{0,8}并/.test(q))return false;
  const request=q.split(/[。；\n]/u).map(s=>s.trim()).filter(Boolean);
  return [request[0],request.at(-1)].some(t=>!!t&&
    /为什么|为何|什么原因|原因是什么|原因有哪些|分析原因|解释原因|是什么导致|预测(?:下|明|未来|之后|后续|一下|接下来)|预计下|what causes|why\b|forecast\b/i.test(t));
}

const noChart = /只(?:要|用|需|需用|能用)?(?:纯)?(?:文字|文本)|不用(?:画|图)|(?:不要|无需|不必|别)(?:再|给我|用|生成|展示|显示)?(?:画|绘|图|作图|可视化)|纯文本|翻译|润色|改写|写(?:一)?(?:首|篇|封)|\b(?:text only|no charts?|without (?:a )?(?:chart|graph)|translate|rewrite)\b/i;
export const visual = /画(?:出|一|图|成|个)|绘制|可视化|图表|[折柱条饼环线状形程]图|花束|拼图|\b(?:plot|chart|visualize|graph)\b/i;

export function prefersText(q:string) {
  const request=q.replace(/(?:不要|不想|别|不能)(?:只|仅)(?:给我|用|要)?(?:纯)?(?:文字|文本)/g,'');
  return noChart.test(request) || explanationOnly(request) ||
    /(?:计算|多少|求|算).{0,12}总和|总和(?:有|为|是)?多少/.test(request)&&!visual.test(request) ||
    /(?:只需要|只想要|只输出|只保留|仅(?:用|需|给我|需要)?)(?:纯)?(?:文字|文本)|不需要(?:作图|画|图|可视化)|(?:只|仅)(?:给我?|说|告诉我|输出|要|需要)(?:一个|最终)?(?:结果|答案|结论|数字|数值)/.test(request);
}
