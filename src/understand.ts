import {structureGoal,type StructureTrace} from './structure-query.js';
import {displayGoal,changeGoal,valueGoal,trendOnly,prefersText,visual,type DisplayGoal} from './display-goal.js';
import { inspectReading, readingDraft, qualitativeQuestion } from './material.js';
import { planReading, type ReadingSubject, type ReadingPlan } from './reading.js';
import { period, readFacts, type Facts } from './facts.js';
import { isTotal, isRate, sequence, shareProblem } from './relations.js';
import { structureIntent } from './structure.js';
import { readStructureFacts, sameStructure } from './structure-facts.js';
import { validateSpec } from './tool.js';
import { calculateMetric, requestedMetric, wantsRawTrend, wantsMinimum, intervalOf, changeFocus, emphasis, asksForDrop, type Analysis, type Metric, type Interval, type Focus } from './metrics.js';
import { comparePeriods, periodSummary, type PeriodComparison } from './compare.js';
import { rateFormatter } from './text.js';
import type { BlockSpec } from './types.js';

export type { Facts, Observation } from './facts.js';
export type Intent = ReadingSubject | 'trend' | 'compare' | 'share' | 'metrics' | 'progress' | 'flow' | 'tree' | 'network' | 'steps' | 'timeline' | 'text';
export type InformationInput = {
  question: string;
  /** Completed plain text, never a partial delta. */
  answer?: string;
  /** An application's explicit observations take precedence over text extraction. */
  data?: Facts;
  /** Explicit host selection, useful for disambiguation and non-Chinese questions. */
  metric?: Metric;
  /** Optional endpoints when the question compares two specific periods. */
  interval?: Interval;
};
type Source = 'data' | 'question' | 'answer' | 'none';
export type Decision = { intent: Intent; source: Source; reason: string;
  reading?: ReadingPlan;
  /** Grounded task choices for an input with records but no question. */
  prompts?:string[];
  /** Node ids and indices into the displayed graph, never a filtered graph. */
  trace?:StructureTrace;
  analysis?: Analysis; /** May differ from analysis.metric for a combined question. */
  displayedMetric?: Metric; choices?: Metric[]; focus?: Focus;
  /** Named together with a request for three separate maxima, on the same periods. */
  comparison?: PeriodComparison;
  /** Highlighted indices into analysis.points, including ties and empty selections. */
  selected?: number[];
} & (
  { action: 'render'; block: BlockSpec; goal:DisplayGoal } | { action: 'text' | 'clarify'; block?: never; goal?:never }
);

export {prefersText} from './display-goal.js';

function intentOf(q:string):Intent | undefined {
  if (prefersText(q)) return 'text';
  if (!visual.test(q) && /(?:平均每|平均每?个?[月年周日季]|每[月年周日季]平均)/.test(q) && !/哪|最|对比|比较|趋势|走势/.test(q)) return 'text';
  const relation=structureIntent(q);
  if (relation==='tree'||relation==='network') return relation;
  if (/流程图|工序图|分支|数据流|flowchart|工作流/i.test(q)) return 'flow';
  if (/时间线|沿革|大事记|timeline/i.test(q)) return 'timeline';
  if (/步骤|操作顺序|怎么做|流程|分步|\bsteps\b/i.test(q)) return 'steps';
  if (/占比|占.{0,20}(?:多少|比例|几成|百分之几)|构成|份额|饼图|环形图|几何拼图|比例分布|\b(?:share|breakdown|proportions?)\b/i.test(q)) return 'share';
  if (/进度|完成率|达成率|\bprogress\b/i.test(q)) return 'progress';
  if (/趋势|走势|变化|增长最多|环比|折线|\btrend\b/i.test(q)) return 'trend';
  if (/比较|对比|排名|排行|高低|最[高低多少大小]|柱状|条形|哪[项个天家]|谁更|\b(?:compare|rank|highest|lowest)\b/i.test(q)) return 'compare';
  if (!visual.test(q) && /总共|一共|合计|总计|总数|平均(?:值|多少)|\b(?:total|average)\b/i.test(q)) return 'text';
  if (/指标|天气|实况|metrics/i.test(q)) return 'metrics';
}

function clarify(intent:Intent, source:Source, reason:string):Decision {
  return {action:'clarify',intent,source,reason};
}
function draw(intent:Exclude<Intent,ReadingSubject|'text'>, source:Source, reason:string, block:BlockSpec, goal=displayGoal(intent)):Decision {
  if (validateSpec({blocks:[block]},{strict:true}).length)
    return clarify(intent,source,'这些记录超出了当前图形的容量或字段限制，请拆分后再画。');
  return {action:'render',intent,source,reason,block,goal};
}

function structure(intent:'steps'|'timeline', source:Source, text:string):Decision {
  const lines = text.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
  const pattern = intent==='steps' ? /^(\d{1,2})[.、)）]\s*(.+)$/ : /^(\d{4}年?(?:\d{1,2}月)?)\s*[:：]\s*(.+)$/;
  const rows = lines.map(l=>l.match(pattern));
  if (rows.length<2 || rows.some((m,i)=>!m || (intent==='steps' && Number(m[1])!==i+1)))
    return clarify(intent,source,intent==='steps'?'请按顺序逐行列出完整步骤。':'请逐行提供日期和对应事件。');
  const items = rows.map(m=>intent==='steps'?{title:m![2]}:{when:m![1],title:m![2]});
  return draw(intent,source,intent==='steps'?'编号连续，按原顺序呈现每个动作。':'每个日期都对应一件事，保留原文的事件顺序。',{type:intent,items});
}

function describeChange(question:string, analysis:Analysis, title:string, rawTrend:boolean) {
  const {points, input, metric, unit, formula} = analysis;
  const values = points.map(x=>x.value);
  const requested = changeFocus(question, values);
  const goal=changeGoal(analysis,requested,question);
  if(trendOnly(question))return {goal,focus:'none' as const,selected:[],reason:goal.evidence,note:formula};
  const matches = emphasis(values, requested);
  const selected = values.flatMap((value,i)=>matches(value)?[i]:[]);
  const names = selected.map(i=>points[i].label).join('、');
  const result = (reason:string, summary=reason) => ({
    goal,focus: selected.length ? requested : 'none' as Focus, selected,
    reason: (rawTrend?'图中保留原始走势。':'')+reason, note: formula+' · '+summary
  });
  if (!selected.length) {
    const subject = requested==='zero'?'持平':requested==='negative' || asksForDrop(question)?'下降':'增长';
    return result('这组数据没有出现'+subject+'。');
  }
  if (requested==='zero' || requested==='negative' || requested==='positive') {
    const subject = requested==='zero'?'持平':requested==='negative'?'下降':'增长';
    return result(names+'与上期相比'+subject+'。');
  }
  const first=points[selected[0]], {value, rows:[i,j]}=first;
  const formatted=metric==='growthRate'?Number(rateFormatter(values)(value)):value;
  const drop=asksForDrop(question);
  const end=requested==='smallestDrop'?'下降最少':requested==='smallestRise'?'增长最少':
    requested==='lowest' && drop ? '下降最多' : title+(requested==='lowest'?'最低':'最高');
  const lead=names+(selected.length>1?'并列':'')+end;
  const example=analysis.computed ? (metric==='growthRate'?
    '（'+input[j].value+' − '+input[i].value+'）÷ '+input[i].value+' × 100%' :
    input[j].value+' − '+input[i].value) : '';
  const amount=formatted+unit;
  const reason=lead+'。'+(selected.length>1?'以'+first.label+'为例，':'')+
    (example ? example+(formatted!==value?' ≈ ':' = ') : '原记录为 ')+amount+'。';
  return result(reason,lead+'，'+(formatted!==value?'约 ':'')+amount);
}

function numeric(data:Facts, source:Source, requested:Intent|undefined, question:string, answer='', explicit?:Metric, range?:Interval):Decision {
  const {items,relation} = data;
  const intent = requested ?? 'compare';
  if (!Array.isArray(items) || !items.length || items.length>84 || (data.unit!==undefined && typeof data.unit!=='string') || items.some(x=>
    typeof x?.label!=='string' || !x.label.trim() || !Number.isFinite(x.value) ||
    (x.unit!==undefined && typeof x.unit!=='string') || (x.target!==undefined && !Number.isFinite(x.target))))
    return clarify(intent,source,'请提供完整的名称和有效数值，每组最多 84 项。');
  if (new Set(items.map(x=>x.label.trim())).size!==items.length)
    return clarify(intent,source,'名称有重复，请标明每一项代表的对象或时间。');
  if (items.some(x=>isTotal(x.label)))
    return clarify(intent,source,'明细和合计不能重复计算，请把合计行单独列出。');
  const units = new Set(items.map(x=>x.unit?.trim() || data.unit?.trim() || ''));
  if (units.size>1 && units.has('')) return clarify(intent,source,'有些项目缺少单位，请先确认各项的计量单位。');
  const unit = [...units][0];
  const series = items.map(({label,value})=>({label,value}));
  const measure = data.measure ?? (isRate(question+'\n'+answer) && /[%％]/.test(unit) ? 'rate':undefined);
  const values = {items:series,...(unit?{unit}:{}),...(relation?{relation}:{}),...(measure?{measure}:{})};
  const metric = explicit ?? requestedMetric(question);
  // A request for all three maxima is different from an unspecified kind
  // of growth. Keep a single time axis and the evidence for all three.
  if (metric==='ambiguous'&&!range&&['trend','compare'].includes(intent)&&
      /(?:原始?值|原始数据|销量)\s*[、，,和与及]\s*增量\s*[、，,和与及]\s*(?:环比)?增长率/.test(question)&&
      /(?:各自|分别|哪|最).{0,14}最[高大多]/.test(question)&&
      !/还是|或者|二选一|同比|年化|仅看|不看|不要|最低|最少|最小/.test(question)) {
    const comparison=comparePeriods(data);
    if (!comparison.ok) return clarify(intent,source,comparison.reason);
    const original=calculateMetric(data,'value');
    if (!original.ok) return clarify(intent,source,original.reason);
    const block={...values,type:'trend',relation:'ordered',measure:'value',focus:'none'};
    return {...draw('trend',source,periodSummary(comparison),block,displayGoal('maxima')),
      analysis:original.analysis,displayedMetric:'value',comparison,focus:'none'};
  }
  if (metric==='ambiguous') return {...clarify('compare',source,'要比较多了多少，还是相对上期增长了百分之几？'),
    choices:['delta','growthRate']};
  if (metric && metric!=='value') {
    if (requested==='share') return clarify('share',source,'请分别指定要比较的变化和要计算份额的整体。');
    if (metric==='growthRate' && /[%％]/.test(unit) && !data.measure && !explicit &&
        !/相对|转化率|留存率|点击率|完成率|成功率|支持率|relative|conversion rate/i.test(question))
      return clarify('compare',source,'这组百分数已经是增长率，还是需要根据各期比率再计算相对变化？');
    const {grain} = sequence(items);
    const interval=range??intervalOf(question);
    if (data.measure!==metric && ((/同比|去年同期|上年同期|年增长率|年化/.test(question) && grain!=='year' && !interval) ||
        (/比上(?:个|一)?月|月环比/.test(question) && !['month','year-month'].includes(grain??''))))
      return clarify('compare',source,'记录的日期和所问基期不匹配，请提供对应的上月或上年同期数据。');
    if (/百分点/.test(question) && !/[%％]/.test(unit) && data.measure!=='delta')
      return clarify('compare',source,'要比较相差几个百分点，请提供同一指标的百分数。');
    const result=calculateMetric(data,metric,interval);
    if (!result.ok) return clarify('compare',source,result.reason);
    const {analysis}=result;
    if (interval) {
      const point=analysis.points[0], [i,j]=point.rows;
      const amount=metric==='growthRate'?rateFormatter([point.value])(point.value):String(point.value);
      const title=metric==='growthRate'?'区间增长率':'区间变化';
      const label=point.label+' · '+title;
      const note=items[i].value+unit+' → '+items[j].value+unit;
      const reason=point.label+'，'+note+'，'+title+(Number(amount)!==point.value?'约':'为')+amount+analysis.unit+'。';
      return {...draw('compare',source,reason,{type:'stats',measure:metric,unit:analysis.unit,
        items:[{label,note,value:point.value}]},changeGoal(analysis)),analysis,displayedMetric:metric,selected:[0]};
    }
    const rawTrend = !explicit && analysis.computed && wantsRawTrend(question);
    const showLine = /趋势|走势|折线|trend/i.test(question);
    const points = rawTrend ? series : analysis.points.map(({label,value})=>({label,value}));
    const monthly=grain==='month' || grain==='year-month';
    const title=metric==='growthRate'?(monthly?'环比增长率':'相邻增长率'):
      analysis.unit==='个百分点'?'百分点变化':monthly?'增量':'相邻增量';
    const {goal,reason,note,focus,selected}=describeChange(question,analysis,title,rawTrend);
    const type = points.length>16?'heatmap':showLine && points.length>1?'trend':/条形图|横条图/.test(question) && points.length<=10?'chart':'columns';
    const block = rawTrend ? {...values,type,
      focusRows:selected.map(i=>analysis.points[i].rows.at(-1)!),
      note:note.length<=80 ? note : analysis.formula} : {type,items:points,unit:analysis.unit,measure:metric,
      focus,
      title,note:note.length<=80 ? note : analysis.formula};
    return {...draw(showLine?'trend':'compare',source,reason,block,goal),analysis,displayedMetric:rawTrend?'value':metric,
      focus,selected};
  }
  if (items.some(x=>x.target!==undefined) || intent==='progress') {
    if (units.size>1 || items.some(x=>x.target===undefined || x.target<=0 || x.value<0))
      return clarify('progress',source,'进度需要每项的实际值和正数目标，两者的单位要一致。');
    return draw('progress',source,'每项都有目标值，可以直接比较完成进度。',{
      ...values,type:'progress',items:items.map(({label,value,target})=>({label,value,target}))
    });
  }
  if (items.length<2) return requested || visual.test(question)
    ? clarify(intent,source,'目前只有一项，请再提供一项可比较的数据。')
    : {action:'text',source,intent:'text',reason:'一个数值可以直接回答，无需额外图形。'};
  if (units.size>1 || relation==='metrics' || intent==='metrics') {
    return draw('metrics',source,units.size>1?'各项单位不同，分别保留原值和单位。':'这些是独立指标，分别列出数值。',{
      type:'stats',items:items.map(({label,value,unit})=>({label,value,unit:unit||data.unit||''}))
    });
  }
  const {timed,problem:gaps} = sequence(items);
  const ordered = relation==='ordered' || (!relation && timed);
  const share = requested==='share' || (!requested && relation==='parts');
  const trend = requested==='trend' || (!requested && ordered);
  if (share) {
    if (gaps) return clarify('share',source,'时间不连续，请确认缺失的记录后再计算整体份额。');
    const problem = shareProblem(series,unit,question+'\n'+answer);
    if (problem) return clarify('share',source,problem);
    if (relation!=='parts' && (/%|％/.test(unit) && !/占比|份额|构成|share/i.test(question)))
      return clarify('share',source,'请先确认各百分比是同一个整体的不同部分。');
    const ring = /环形图|饼图/.test(question) || (items.length<=4 && !/占比条/.test(question));
    return draw('share',source,'问题关注各项占整体的份额，保留原值并标出比例。',{...values,type:ring?'donut':'segments'});
  }
  const comparison=calculateMetric(data,'value');
  const focus=trend&&trendOnly(question)?'none' as const:wantsMinimum(question)?'lowest' as const:'highest' as const;
  const goal=valueGoal(question,trend,focus==='lowest');
  const info=comparison.ok?{analysis:comparison.analysis,displayedMetric:'value' as const,
    focus,selected:focus==='none'?[]:comparison.analysis[focus]}:{};
  if (trend) {
    if (!ordered) return clarify('trend',source,'趋势需要先后顺序，请提供时间或明确的排列顺序。');
    if (gaps)
      return clarify('trend',source,gaps);
    // The standalone renderer marks a peak by default. Forward the explicit
    // absence of a target as well as requests for a minimum or maximum.
    if (items.length>16) return {...draw('trend',source,'记录较多，用色块按原顺序呈现每项高低。',{...values,type:'heatmap',focus},goal),...info};
    return {...draw('trend',source,'要看相邻记录如何变化，按顺序连接各个数值。',{...values,type:'trend',focus},goal),...info};
  }
  if (items.length>16) return {...draw('compare',source,'柱状图最多容纳 16 项，改用色块保留全部 '+items.length+' 项及其原值。',{...values,type:'heatmap'},goal),...info};
  const type = /柱状图|柱形图/.test(question) || items.length>10 || (timed && !/条形图|横条图/.test(question)) ? 'columns' : 'chart';
  return {...draw('compare',source,'要比较大小，让每项从同一条基线出发，保留原来的排列顺序。',{...values,type,
    ...(wantsMinimum(question)?{focus:'lowest'}:{})},goal),...info};
}

/** Local, deterministic decision for one completed set of facts. No DOM or model call. */
export function understand({question,answer='',data,metric,interval}:InformationInput):Decision {
  const requested = intentOf(question) ?? (metric || requestedMetric(question)?'compare':undefined);
  const text = (reason:string):Decision=>({action:'text',intent:'text',source:'none',reason});
  if (requested==='text') return text('这次需要直接给出文字或一个结果，保留原回答。');
  if (!data && !metric && !interval) {
    if(readingDraft(question))return text('等草稿逐条写出后，再按内容作图。');
    const match=inspectReading(question,answer);
    if (match && 'action' in match) return {action:match.action,intent:match.subject,reason:match.reason,source:'question',...(match.prompts?{prompts:match.prompts}:{})};
    if (match && (match.source==='question' || !/无法(?:核实|确认|确定|获取)|假设|虚构|模拟数据|仅为示例/.test(answer))) {
      const {block,source}=match, reading=planReading(block)!;
      return {action:'render',intent:block.subject,block,source,reading,goal:reading.goal,selected:reading.selected,
        reason:reading.summary||reading.guide};
    }
  }
  if (!data && /无法(?:核实|确认|确定|获取)|数据不(?:足|完整)|(?:仅为|以下为|假设|虚构)(?:示例|模拟|数据)|请(?:先)?(?:补充|提供)/.test(answer))
    return clarify(requested??'compare','none','回答提示信息尚未确认，请补充或核对数据。');
  if (data) return numeric(data,'data',requested,question,'',metric,interval);
  if (question.length>12000 || answer.length>12000 || /~~~|\x60\x60\x60/.test(question+answer))
    return text('内容过长或包含代码块，保留原文以免误读。');
  const kind=structureIntent(question);
  const explicit=kind||/[→↔]|->|下设|下辖|隶属于|(?:与|和).{1,16}(?:合作|协作)|依赖/.test(question);
  if (explicit && !metric && !interval && requested!=='timeline') {
    const a=readStructureFacts(question,kind);
    const b=answer.trim()?readStructureFacts(answer,kind??a?.kind,true):undefined;
    if(a&&b&&!sameStructure(a,b))
      return clarify(a.kind,'none','提问和回答中的关系不同，请先确认要保留的连接。');
    const facts=a??b;
    if(facts){
      const {goal,trace}=structureGoal(facts.kind,facts.block,question);
      const result=draw(facts.kind,a?'question':'answer',facts.reason,facts.block,goal);
      return trace&&result.action==='render'?{...result,trace}:result;
    }
    if(kind==='tree'||kind==='network'||kind==='flow'&&requested!=='steps'||requested==='flow'||/[→↔]|->/.test(question))
      return clarify(kind??'flow',answer?'answer':'question',
        kind==='tree'?'请逐项指明上级，或用缩进标出每层归属。':
        kind==='network'?'请标明每一对参与者、关系和方向。':'请标明每一步的去向，分支或回到前一步时写清条件。');
  }
  if (requested==='steps' || requested==='timeline') {
    if (answer.trim()) return structure(requested,'answer',answer);
    return structure(requested,'question',question);
  }
  const q = readFacts(question);
  const a = readFacts(answer);
  // "天气" or "指标" names a topic, not a drawing. When such a lookup is
  // answered in prose, the reader has no records to supply or correct.
  const lookup = requested==='metrics' && !visual.test(question);
  if (q===null || a===null) {
    if (!requested && !visual.test(question) || lookup && q===undefined) return text('无法确认数据的范围，保留原文。');
    return clarify(requested??'compare',a===null?'answer':'question','没有识别到唯一、完整的一组记录，请核对缺项、单位和列数。');
  }
  if (q && a) {
    const entries = (d:Facts)=>d.items.map(({label,value,unit})=>[label,value,unit??d.unit]);
    if (JSON.stringify(entries(q))!==JSON.stringify(entries(a)))
      return clarify(requested??'compare','none','问题和回答里有两组不同的数据，请指定要画哪一组。');
  }
  const facts = q ?? a;
  if (facts) {
    if (!requested && !visual.test(question) && !facts.items.every(i=>i.unit || period(i.label)))
      return text('这些数值的用途不明确，保留原文。');
    return numeric(facts,q?'question':'answer',requested,question,answer,metric,interval);
  }
  if (qualitativeQuestion(question) && !metric && !interval)
    return text('保留原文中的语境和限定，等待能逐条核对的材料。');
  if (lookup) return text('回答里没有能逐项核对的数值，保留原文。');
  if (requested || visual.test(question))
    return clarify(requested??'compare','none','还缺少能直接绘制的记录，请提供名称、数值和单位。');
  return text('没有明确的比较、顺序或组成关系，直接阅读文字更清楚。');
}
