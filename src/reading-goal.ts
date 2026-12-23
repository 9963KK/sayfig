import type {DisplayGoal} from './display-goal.js';
import {groupResult} from './groups.js';
import {rateLabels,type RateLens} from './rates.js';
import {rateEvidence} from './reading-rates.js';
import type {ReadingLens,ReadingPlan,ReadingSubject,ScheduleEvent} from './reading.js';

// The task can be resolved from the request and the supplied facts. It cannot
// depend on a palette, an illustration, or which form happened to be first.
export type ReadingGoal=DisplayGoal & {
  lens:ReadingLens;
  change?:ChangeFocus;
};
export type ChangeFocus=NonNullable<ScheduleEvent['rain']>;
export const changes={move:'换场地',cancel:'取消',stay:'照常',unknown:'待确认'} as const;

const bases:Record<ReadingLens,string>={
  containment:'逐项核对两份清单。内层的每一项都必须出现在外层，名称完全相同的清单合并说明。',
  membership:'把每个名称与列出它的全部组对应起来。空心只说明这份清单未列出。',
  subsetOf:'逐组核对该组的每一项是否都列在参照组中。包括同名项完全相同的其他组。',
  supersetOf:'逐组核对是否列出了参照组的每一项。包括同名项完全相同的其他组。',
  allGroups:'名称必须逐字出现在每一组。',unique:'每个名称恰好由一组列出。',partial:'只列出至少一组有、至少一组未列出的名称。',
  exactly:'逐项数清出现的组数，多一组或少一组都不算。',atLeast:'逐项核对出现的组数，达到门槛或更多都算。',
  together:'指定的组都要列出，允许其他组也列出。',onlyIn:'指定的组都要列出，其他组都没有列出。',
  except:'包含指定的组，排除明确指出的组，未指定的组不限。',member:'按完整名称逐行核对。保留原始位置，不合并近似名称。',
  pairDifference:'只比较指定的两组。一边列出、另一边未列出的名称分别保留，其他组不影响结果。',
  agreement:'按原文逐字核对，明确更正只替换同一来源的原说法。',
  outlier:'三处各有一种当前写法，两处相同，找出单独的一处。写法出现的次数不能证明真伪。',
  withdrawn:'只标出有明确更正的原记录。核对来源、事项以及更正前的写法是否相符。',
  countRate:'分别比较人数和比例。',count:'核对达成人数。',base:'核对基数。',rate:'逐组计算比例。',
  difference:'核对每个名称在哪一份清单出现。',intersection:'同一个名称要在两份清单中都能找到。',
  firstOnly:'第一份有这个名称，第二份没有列出。',secondOnly:'第二份有这个名称，第一份没有列出。',
  overlap:'比较起止时间。前一场结束时下一场开始，重合为零。',
  wetOverlap:'仅比较已确认举行的活动的起止时间，排除取消和未定。',
  venue:'时间必须有交集，使用的场地也必须相同。',originalVenue:'核对原定地点和时间，保留后来取消的原计划。',
  rain:'逐项核对原安排和明确写出的调整。没写调整的活动保留为待确认。',
  current:'只采纳明确更正同一件事的记录。',history:'按原文追溯每一次明确替换的日期或时间。',
  bearings:'只采用明确写出的方向关系。',around:'只核对和参照点直接相连的方位。',
  eligible:'每一个必要条件都要有明确的肯定依据。',absent:'至少一项有明确的否定记录。没写明、说法不一或待确认都不算缺少。',gaps:'区分明确缺少、未说明和互相矛盾的说法。',
  rhythm:'逐句核对字数，标点和空格不计入。',echo:'逐字匹配指定的词，保留原句的位置。',
  voices:'保留发言人和原话。',conditions:'查找发言中明确写出的前提。',
  source:'按输入顺序逐条核对原文。'
};
const changeQuestion:Record<ChangeFocus,string>={
  move:'哪些活动换了场地？',cancel:'哪些活动取消了？',stay:'哪些活动照常举行？',unknown:'哪些活动的安排还要确认？'
};
export function readingGoal(lens:ReadingLens,label:string,question:string,facts:Partial<ReadingPlan>):ReadingGoal{
  if(facts.groups&&lens!=='source'){
    const result=groupResult(facts.groups);
    return {lens,label:result.label,question:result.question,evidence:bases[lens]};
  }
  if(facts.sources&&lens==='agreement')question='各来源的「'+facts.sources.field+'」写法一致吗？';
  if(facts.rates&&lens!=='source'){
    const {kind}=facts.rates;
    const metric=lens as RateLens;
    return {lens,label:rateLabels(kind)[metric]+(facts.rank==='lowest'?' · 最低值':''),question,evidence:rateEvidence(kind,metric)};
  }
  if(lens==='around'&&facts.directions)question='以'+facts.directions.anchor+'为参照，其他地点在哪个方向？';
  if(facts.requirements&&lens!=='source'){
    const names=facts.requirements.join('、');
    question=lens==='absent'?'关于'+names+'，哪些选项明确有缺项？':lens==='gaps'?'关于'+names+'，哪些选项还要确认？':'哪些选项明确具备'+names+'？';
  }
  const change=facts.change;
  if(change)return {lens,change,label:changes[change],question:'下雨后，'+changeQuestion[change],evidence:bases[lens]};
  if(lens==='venue'&&facts.rain)return {lens,label:'雨天共用场地',question:'下雨后，哪些活动会同时用到同一场地？',
    evidence:'先核对调整后的地点，再查同一场地重叠的时段。取消和地点未定的活动不计入。'};
  return {lens,question,evidence:bases[lens],label};
}

export const wetQuery=(q:string)=>!/没有下雨|没下雨|不下雨|未下雨|不考虑雨天|忽略雨天/.test(q)&&
  /雨天|下雨|遇雨|如果有雨|雨案|雨后|(?:调整|改动|变更|改址)后/.test(q);
const original=/原计划|原安排|原定|原日程|常规|晴天|没(?:有)?下雨|没(?:有)?雨|不下雨|未下雨|正常情况|不考虑雨天|忽略雨天/;
const place=/共用|撞场|抢.{0,5}(?:会议室|会场|场地)|(?:同时|重[叠合]|重复|撞|冲突|占用).{0,12}同(?:一|个|一间|一处|一个|时).{0,6}(?:场地|地点|会场|会议室|教室|房间)|(?:场地|地点|会场|会议室|教室|房间).{0,6}(?:冲突|撞|同时|重复使用|重复预订|重复占用)/;
const time=/撞(?:期|时间)|时间.{0,6}(?:重[合叠]|冲突|相撞|交叉)|重[合叠].{0,6}时间|同时(?:进行|举行|开展|开场)|场次冲突|安排.{0,5}冲突|哪.{0,8}场.{0,4}冲突|时段.{0,6}(?:重[合叠]|冲突)|重叠时段/;
const modified=/改了场地|(?:调整|换)(?:了)?(?:活动)?(?:地方|地点|场地)|改(?:到|在|至|地点|场地|址)|移(?:入|至|往|到)|转移|挪到|搬(?:到|去)|改去/;
const cancelled=/取消|停办|暂停|不(?:再)?举行|不(?:再)?举办/;
const retained=/照常|维持原样|原地不变|不变|照旧/;
const pending=/待确认|未确定|没确认|不确定|未确认|还要确认|要核实|待定|另行通知|没写|未说明/;

// Scope exclusions apply to the question only. A negative statement
// inside a source row is evidence and must be preserved verbatim.
export function requestedScope(q:string){
  return q.split(/[，,]/u).filter(s=>
    !/^(?:请|先|暂时|暂|这次)?(?:不考虑|忽略|不管|别管|不用看|不看|不要求|先排除|无需关注)(?!雨天|下雨)/u.test(s.trim())&&
    !/(?:先不看|暂不考虑|不考虑|先忽略|先不管)[。！？?]?$/u.test(s.trim())
  ).join('，');
}

export function changeFocus(q:string):ChangeFocus|undefined{
  const matched=(['move','cancel','stay','unknown'] as const)
    .filter((_,i)=>[modified,cancelled,retained,pending][i].test(q));
  return matched.length===1?matched[0]:undefined;
}

// "If it rains" selects the scenario. It does not answer what to compare.
export function scheduleIntent(q:string,known=false):ReadingLens|undefined{
  const wet=wetQuery(q);
  if(place.test(q)||/重复(?:预[订定]|占用|使用).{0,5}(?:场地|会场|会议室|教室|房间)/u.test(q))return original.test(q)?'originalVenue':'venue';
  if(time.test(q)||known&&/重[合叠]|冲突|重合多久|看时间/.test(q))return wet?'wetOverlap':'overlap';
  if(wet&&/变化|变更|改变|有变|调整|哪些.{0,8}改|改动|怎么改|雨天安排|雨天方案|雨案|预案|雨天去向/.test(q)||
     (wet||known||/活动|场次|场地/.test(q))&&(modified.test(q)||cancelled.test(q)||retained.test(q)||pending.test(q)))return 'rain';
  if(/(?:画出|展示|列出|看|绘制).{0,6}(?:时间表|日程表?|时间安排)/.test(q))return 'overlap';
}

export type ReadingGap={action:'clarify'|'text';subject:ReadingSubject;reason:string;prompts?:string[]};
// Reject competing tasks before a valid fragment of the request (e.g.
// "must have a projector") can turn into the answer to a different question.
export function evidenceGap(subject:ReadingSubject,q:string):ReadingGap|undefined{
  q=q.replace(/(?:不考虑|不需要|忽略|无需|不用|不问|不看|别管|不推测|不推断)(?:比较|判断|显示|标注|估算)?(?:距离|路程|价格|租金|费用|容量|预算|远近)/gu,'');
  const need=(reason:string):ReadingGap=>({action:'clarify',subject,reason});
  if(/为什么|为何|原因|动机|暗示|象征|寓意|隐喻|预测|影响|值不值得|值得去|评价|合理吗|有道理吗|就代表/.test(q))
    return {action:'text',subject,reason:'需要解释或判断，现有记录只能核对原文。'};
  if(subject==='schedule'&&/(?:没(?:有)?|未|不(?:用|需|需要)?|除(?:了)?)(?:被|要|再)?(?:取消|换(?:了)?(?:地方|地点|场地)|改动|照常|变更|变动)/u.test(q))
    return {action:'text',subject,reason:'要逐条核对否定条件，原文没写的安排不能当作已确认。'};
  if(subject==='schedule'&&/挤得下|够不够用|容量|容得下|容纳|坐得下|坐下|容得了|场地够|装得下|人数上限/.test(q))
    return need('判断场地够不够用，还需要同时在场的人数和可容纳人数。');
  if(subject==='voices'&&/谁|哪些人/.test(q)&&
    (/没(?:有)?(?:附带|提出|带有|提到|说|提|加|设置)?.{0,4}(?:条件|前提)/.test(q)||
     !/前提|条件/.test(q)&&/支持|反对|同意|赞成|担心/.test(q)))
    return {action:'text',subject,reason:'请直接核对发言人的原话和限定条件。'};
  if(subject==='schedule'&&(retained.test(q)||pending.test(q))&&
    /(?:哪些|哪几|谁).{0,15}(?:调整|改动|变化|取消|换场地).{0,8}(?:哪些|哪几|谁)/u.test(q))
    return {action:'text',subject,reason:'问题同时涉及多种安排，按原文分别核对每一类。'};
  if((subject==='directions'||subject==='options'||subject==='schedule')&&
    /最近|最远|远近|近一点|更近|更远|路程|步行|走路|多远|距离|几公里|几米|多长时间能到|走过去|要多久|车程|怎么走|最快到达/.test(q))
    return need('判断远近或路程，需要实际距离或行程时间。');
  if(['options','schedule','lists','revisions'].includes(subject)&&
    /租金|租费|价格|票价|预算|最低价|最便宜|便宜|最贵|划算|费用|性价比|花费|利润/.test(q))
    return need('要比较费用，还需要同一口径的价格。');
  // A filter or a reference point does not establish the requested ranking.
  // Prefer an explicit gap to returning an answer to just the first clause.
  if(subject==='options'||subject==='directions'||subject==='schedule'){
    const ranking=/(?:更|最)(?:大|小|高|低|快|慢|多|少|强|弱|省|短|长|优|好|差|合适|适合|方便|便捷|宽敞|安静|舒服|舒适|实惠)|比较好|性价比|排名|排序|推荐/.test(q);
    if(/面积|占地/.test(q)&&(ranking||/多大|多少|平方/.test(q)))return need('请补充各场地的面积和单位，才能比较大小。');
    if(/通行|绕路|省时|省力|好走|去起来/.test(q)||subject==='directions'&&/方便|便捷/.test(q))
      return need('方位不能说明通行是否方便，还需要路线、用时或通行条件。');
    if(ranking&&subject!=='schedule')return need('要给选项排序，请补充比较标准和对应的记录。');
  }
  if(subject==='lists'&&/速度|性能|效率|快多少|快了多少/.test(q))
    return need('清单只能核对名称。比较性能还需要实际测量结果。');
  if(subject==='voices'&&/表决|通过了吗|最终决定|投票结果|谁会同意|已经同意/.test(q))
    return need('发言不能证明最终决定，请补充明确的表决或决定记录。');
}
